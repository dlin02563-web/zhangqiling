import { net } from 'electron'

type FetchLike = typeof fetch

/**
 * Main-process requests to the official service (desk) must go through
 * Electron's `net.fetch` so they honour the OS proxy and certificate stack.
 * Node's global fetch connects directly, which stalls login on macOS when the
 * user is behind a proxy and the overseas edge is flaky.
 *
 * Outside the Electron main process (unit tests, scripts) the electron module
 * has no `net`, so this falls back to the global fetch. The fallback is
 * resolved on every call so tests can stub `globalThis.fetch`.
 */
let cachedNetFetch: FetchLike | undefined
let netFetchResolved = false

const resolveNetFetch = (): FetchLike | undefined => {
  if (netFetchResolved) return cachedNetFetch
  netFetchResolved = true
  try {
    const candidate = (net as unknown as { fetch?: unknown } | undefined)?.fetch
    cachedNetFetch = typeof candidate === 'function' ? (candidate as FetchLike) : undefined
  } catch {
    cachedNetFetch = undefined
  }
  return cachedNetFetch
}

export const serviceFetch: FetchLike = (input, init) =>
  (resolveNetFetch() ?? globalThis.fetch)(input, init)
