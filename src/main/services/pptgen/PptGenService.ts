import { app } from 'electron'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import {
  PPTGEN_JOBS_PATH,
  type PptGenAssembleRequest,
  type PptGenAssembleResult,
  type PptGenCreateRequest,
  type PptGenCreateResult,
  type PptGenJobResult,
  type PptGenPage
} from '../../../shared/pptgen'
import { getAppRuntime, serviceApiUrl } from '../app/AppRuntime'
import type { StorageService } from '../storage/StorageService'
import { buildDesktopAppGatewayHeaders } from '../officialApi/appClient'
import { currentDomesticDesktopAccount, DesktopAccountError } from '../officialApi/desktopAccount'
import { buildPptx } from './pptxBuilder'

const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value))

const errorCode = (error: unknown): string => {
  if (error instanceof DesktopAccountError) return 'signed_out'
  return 'unavailable'
}

type Scope = ReturnType<ReturnType<typeof currentDomesticDesktopAccount>['managedCallScope']>

async function pptRequest(
  scope: Scope,
  method: 'GET' | 'POST',
  url: string,
  body?: string
): Promise<Response> {
  const send = (token: string) =>
    fetch(url, {
      method,
      headers: {
        ...buildDesktopAppGatewayHeaders({ method, url, body }),
        authorization: 'Bearer ' + token,
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.any([scope.session, AbortSignal.timeout(30_000)])
    })
  const token = await scope.accessToken()
  let response = await send(token)
  if (response.status === 401) {
    await response.body?.cancel()
    response = await send(await scope.accessToken(token))
  }
  return response
}

function parsePages(value: unknown): PptGenPage[] {
  if (!Array.isArray(value)) return []
  const pages: PptGenPage[] = []
  for (const item of value) {
    if (!record(item)) continue
    const { index, role, title, svg } = item
    if (typeof index !== 'number' || typeof svg !== 'string' || !svg) continue
    pages.push({
      index,
      role: typeof role === 'string' ? role : '',
      title: typeof title === 'string' ? title : '',
      svg
    })
  }
  return pages.sort((a, b) => a.index - b.index)
}

export async function createPptJob(request: PptGenCreateRequest): Promise<PptGenCreateResult> {
  try {
    if (getAppRuntime().distribution !== 'domestic') return { status: 'error', error: 'signed_out' }
    const topic = String(request.topic || '').trim()
    const material = String(request.material || '')
      .trim()
      .slice(0, 20000)
    const pages = Math.min(16, Math.max(6, Math.floor(Number(request.pages) || 10)))
    const style = request.style === 'light' || request.style === 'gold' ? request.style : 'dark'
    if (!topic) return { status: 'error', error: 'invalid_input' }
    const scope = currentDomesticDesktopAccount().managedCallScope()
    const url = serviceApiUrl('domestic', PPTGEN_JOBS_PATH)
    const body = JSON.stringify({ topic, material, pages, style })
    const response = await pptRequest(scope, 'POST', url, body)
    if (!response.ok) {
      await response.body?.cancel()
      return { status: 'error', error: response.status === 401 ? 'signed_out' : 'unavailable' }
    }
    const result: unknown = await response.json().catch(() => undefined)
    if (!record(result) || typeof result.jobId !== 'string' || !result.jobId) {
      return { status: 'error', error: 'unavailable' }
    }
    return {
      status: 'started',
      jobId: result.jobId,
      total: typeof result.total === 'number' ? result.total : pages
    }
  } catch (error) {
    return { status: 'error', error: errorCode(error) }
  }
}

export async function getPptJob(jobId: string): Promise<PptGenJobResult> {
  try {
    if (getAppRuntime().distribution !== 'domestic') return { status: 'error', error: 'signed_out' }
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(jobId)) return { status: 'error', error: 'unavailable' }
    const scope = currentDomesticDesktopAccount().managedCallScope()
    const url = serviceApiUrl('domestic', `${PPTGEN_JOBS_PATH}/${encodeURIComponent(jobId)}`)
    const response = await pptRequest(scope, 'GET', url)
    if (!response.ok) {
      await response.body?.cancel()
      return { status: 'error', error: response.status === 401 ? 'signed_out' : 'unavailable' }
    }
    const result: unknown = await response.json().catch(() => undefined)
    if (!record(result)) return { status: 'error', error: 'unavailable' }
    const status =
      result.status === 'done' || result.status === 'failed' ? result.status : 'running'
    return {
      status,
      jobId,
      total: typeof result.total === 'number' ? result.total : 0,
      done: typeof result.done === 'number' ? result.done : 0,
      ...(typeof result.error === 'string' && result.error ? { error: result.error } : {}),
      pages: parsePages(result.pages)
    }
  } catch (error) {
    return { status: 'error', error: errorCode(error) }
  }
}

const sanitizeFileName = (topic: string): string => {
  const cleaned = topic
    .replace(/[\\/:*?"<>|]/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .replace(/[. ]+$/g, '')
  return cleaned || 'PPT'
}

async function resolveWorkspaceDir(storageService: StorageService): Promise<string> {
  try {
    const workspaces = await storageService.workspace.listWorkspaces()
    for (const workspace of workspaces) {
      const rootPath = String(workspace.root_path || '').trim()
      if (!rootPath) continue
      const stat = await fs.stat(rootPath).catch(() => undefined)
      if (stat?.isDirectory()) return rootPath
    }
  } catch {
    // fall through to the documents folder
  }
  return app.getPath('documents')
}

async function uniqueTargetPath(dir: string, fileName: string): Promise<string> {
  const ext = path.extname(fileName)
  const base = fileName.slice(0, fileName.length - ext.length)
  let candidate = path.join(dir, fileName)
  for (let n = 2; ; n += 1) {
    try {
      await fs.access(candidate)
      candidate = path.join(dir, `${base} (${n})${ext}`)
    } catch {
      return candidate
    }
  }
}

export async function assemblePpt(
  storageService: StorageService,
  request: PptGenAssembleRequest
): Promise<PptGenAssembleResult> {
  try {
    const svgs = (request.pages || [])
      .map((page) => page.svg)
      .filter((svg) => typeof svg === 'string' && svg)
    if (svgs.length === 0 || svgs.length > 16) return { success: false, error: 'invalid_pages' }
    const buffer = await buildPptx(svgs)
    const dir = await resolveWorkspaceDir(storageService)
    const fileName = `${sanitizeFileName(String(request.topic || ''))}.pptx`
    const targetPath = await uniqueTargetPath(dir, fileName)
    await fs.writeFile(targetPath, buffer)
    return { success: true, filePath: targetPath, fileName: path.basename(targetPath) }
  } catch {
    return { success: false, error: 'assemble_failed' }
  }
}
