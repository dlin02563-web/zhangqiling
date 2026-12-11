import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.resetModules()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('falls back to the global fetch when Electron net is unavailable', async () => {
  vi.doMock('electron', () => ({}))
  const response = Response.json({ ok: true })
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  const { serviceFetch } = await import('../../../../src/main/utils/serviceFetch')
  const result = await serviceFetch('https://desk.lindongai.cn/api/v1/free/token', { method: 'POST' })
  expect(result).toBe(response)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock).toHaveBeenCalledWith('https://desk.lindongai.cn/api/v1/free/token', { method: 'POST' })
})

it('uses Electron net.fetch when it is available', async () => {
  const netFetch = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ ok: true }))
  vi.doMock('electron', () => ({ net: { fetch: netFetch } }))
  const fetchMock = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fetchMock)
  const { serviceFetch } = await import('../../../../src/main/utils/serviceFetch')
  await serviceFetch('https://desk.lindongai.cn/api/v1/free/token', { method: 'POST' })
  expect(netFetch).toHaveBeenCalledTimes(1)
  expect(netFetch).toHaveBeenCalledWith('https://desk.lindongai.cn/api/v1/free/token', { method: 'POST' })
  expect(fetchMock).not.toHaveBeenCalled()
})

it('resolves the global fetch on every call so stubs keep working', async () => {
  vi.doMock('electron', () => ({}))
  const first = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ first: true }))
  vi.stubGlobal('fetch', first)
  const { serviceFetch } = await import('../../../../src/main/utils/serviceFetch')
  await serviceFetch('https://desk.lindongai.cn/api/v1/free/token', { method: 'POST' })
  const second = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ second: true }))
  vi.stubGlobal('fetch', second)
  await serviceFetch('https://desk.lindongai.cn/api/v1/free/token', { method: 'POST' })
  expect(first).toHaveBeenCalledTimes(1)
  expect(second).toHaveBeenCalledTimes(1)
})
