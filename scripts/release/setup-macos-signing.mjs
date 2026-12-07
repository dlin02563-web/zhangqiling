import { execFile } from 'node:child_process'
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

const { stdout } = await runSecurity(
  ['find-identity', '-v', '-p', 'codesigning'],
  'verifying signing identity'
)
if (!stdout.includes('Ncurator Update Signing')) {
  throw new Error('Ncurator Update Signing was imported but is not a valid code-signing identity')
}
process.stdout.write('[release] Ncurator Update Signing is installed and trusted\n')
