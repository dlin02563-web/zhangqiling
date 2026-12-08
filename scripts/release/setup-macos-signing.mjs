import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'
import { loadReleaseEnvironment } from './shared/environment.mjs'

const execFileAsync = promisify(execFile)
const ROOT = process.cwd()
await loadReleaseEnvironment(ROOT)

if (process.platform !== 'darwin') throw new Error('macOS signing setup must run on macOS')
const p12Path = String(process.env.CSC_LINK || '').trim()
const password = String(process.env.CSC_KEY_PASSWORD || '')
if (!p12Path || !password) {
  throw new Error('CSC_LINK and CSC_KEY_PASSWORD must be configured in .env')
}

// CI passes a dedicated temporary keychain here; local runs keep using the
// login keychain. Importing into the login keychain on a headless runner can
// block forever on an interactive authorization prompt, so the CI keychain
// must be created unlocked with a known password (see build-installers.yml).
const keychain =
  String(process.env.MAC_SIGNING_KEYCHAIN || '').trim() ||
  path.join(os.homedir(), 'Library', 'Keychains', 'login.keychain-db')
const keychainPassword = String(process.env.MAC_SIGNING_KEYCHAIN_PASSWORD || '')

// A stuck `security` call used to hang the whole job until the 180-minute
// job timeout; fail fast instead so the log shows which call blocked.
const SECURITY_TIMEOUT_MS = 120_000

const runSecurity = async (args, label) => {
  process.stdout.write(`[release] ${label}\n`)
  return execFileAsync('/usr/bin/security', args, { timeout: SECURITY_TIMEOUT_MS })
}

await runSecurity(
  [
    'import',
    p12Path,
    '-k',
    keychain,
    '-P',
    password,
    '-T',
    '/usr/bin/codesign',
    '-T',
    '/usr/bin/security'
  ],
  'importing signing certificate'
).catch((error) => {
  const stderr = String(error?.stderr || '')
  if (!stderr.includes('already exists')) {
    throw new Error(
      `failed to import macOS signing certificate: ${stderr.trim() || error.message}`
    )
  }
})

if (keychainPassword) {
  // Pre-authorize codesign to use the imported key without prompting.
  await runSecurity(
    [
      'set-key-partition-list',
      '-S',
      'apple-tool:,apple:,codesign:',
      '-s',
      '-k',
      keychainPassword,
      keychain
    ],
    'authorizing codesign for the signing keychain'
  )
}

const isIdentityListed = async () => {
  try {
    const { stdout } = await runSecurity(
      ['find-identity', '-v', '-p', 'codesigning', keychain],
      'checking signing identity'
    )
    return stdout.includes('Ncurator Update Signing')
  } catch {
    return false
  }
}

if (!(await isIdentityListed())) {
  // A self-built certificate is not a valid code-signing identity until
  // macOS trusts it: `find-identity -p codesigning` (and electron-builder's
  // identity lookup) only lists identities that pass the code-signing
  // policy. Importing the P12 alone is not enough on a fresh keychain —
  // the login keychain on the signing Mac has the certificate marked
  // trusted, a CI keychain does not. Export the certificate and trust it
  // for code signing before verifying.
  const certPemPath = path.join(os.tmpdir(), 'ncurator-update-signing.pem')
  try {
    const { stdout: certPem } = await runSecurity(
      ['find-certificate', '-c', 'Ncurator Update Signing', '-p', keychain],
      'exporting signing certificate'
    )
    fs.writeFileSync(certPemPath, certPem)
    const trustArgs = (admin, targetKeychain) => [
      'add-trusted-cert',
      ...(admin ? ['-d'] : []),
      '-r',
      'trustRoot',
      '-p',
      'codeSign',
      '-k',
      targetKeychain,
      certPemPath
    ]
    // User-domain trust first (no elevation); fall back to the admin
    // domain under sudo on CI, where sudo is passwordless.
    await runSecurity(
      trustArgs(false, keychain),
      'trusting signing certificate for code signing'
    ).catch(async (error) => {
      process.stdout.write(
        `[release] warning: user trust for the signing certificate failed: ${String(error?.stderr || error.message).trim()}\n`
      )
      if (process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true') {
        await execFileAsync(
          'sudo',
          ['-n', '/usr/bin/security', ...trustArgs(true, '/Library/Keychains/System.keychain')],
          { timeout: SECURITY_TIMEOUT_MS }
        ).catch((sudoError) => {
          process.stdout.write(
            `[release] warning: admin trust for the signing certificate failed: ${String(sudoError?.stderr || sudoError.message).trim()}\n`
          )
        })
      }
    })
  } catch (error) {
    process.stdout.write(
      `[release] warning: could not establish trust for the signing certificate: ${String(error?.stderr || error.message).trim()}\n`
    )
  } finally {
    try {
      fs.unlinkSync(certPemPath)
    } catch {}
  }
}

const { stdout } = await runSecurity(
  ['find-identity', '-v', '-p', 'codesigning', keychain],
  'verifying signing identity'
)
if (!stdout.includes('Ncurator Update Signing')) {
  const diagnostics = []
  for (const args of [
    ['find-identity', '-v', keychain],
    ['find-identity', '-v', '-p', 'codesigning']
  ]) {
    try {
      const result = await runSecurity(args, 'diagnosing signing identities')
      diagnostics.push(`$ security ${args.join(' ')}\n${result.stdout}`)
    } catch (error) {
      diagnostics.push(
        `$ security ${args.join(' ')}\n(error: ${String(error?.stderr || error.message).trim()})`
      )
    }
  }
  throw new Error(
    'Ncurator Update Signing was imported but is not a valid code-signing identity\n' +
      diagnostics.join('\n')
  )
}

// `find-identity` listing the certificate is not proof that `codesign` can
// use it: a certificate whose key usage forbids code signing is still listed,
// yet every `codesign --sign` fails with "no identity found". Prove the
// identity with a real signature on an unsigned binary now, while the
// failure is cheap, instead of ten minutes into packaging.
const testBinaryPath = path.join(os.tmpdir(), 'ncurator-codesign-test')
await execFileAsync('/bin/cp', ['/bin/echo', testBinaryPath])
await execFileAsync('/usr/bin/codesign', ['--remove-signature', '--force', testBinaryPath]).catch(
  () => {}
)
try {
  await execFileAsync(
    '/usr/bin/codesign',
    ['--sign', 'Ncurator Update Signing', '--force', '--keychain', keychain, testBinaryPath],
    { timeout: SECURITY_TIMEOUT_MS }
  )
} catch (error) {
  throw new Error(
    `Ncurator Update Signing cannot sign: ${String(error?.stderr || error.message).trim()}`
  )
}
await execFileAsync('/usr/bin/codesign', ['--verify', '--verbose', testBinaryPath])
try {
  fs.unlinkSync(testBinaryPath)
} catch {}
process.stdout.write('[release] Ncurator Update Signing test signature verified\n')
process.stdout.write('[release] Ncurator Update Signing is installed and trusted\n')
