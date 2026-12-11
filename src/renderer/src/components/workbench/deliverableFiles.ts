import type { AssistantArtifactItem } from './types'

export type DeliverableKind =
  | 'word'
  | 'excel'
  | 'ppt'
  | 'pdf'
  | 'image'
  | 'markdown'
  | 'text'
  | 'html'

export type DeliverableFile = {
  path: string
  fileName: string
  kind: DeliverableKind
  extension: string
  applyId?: string
  format?: 'docx' | 'pptx'
}

const KIND_BY_EXTENSION: Record<string, DeliverableKind> = {
  docx: 'word',
  xlsx: 'excel',
  xlsm: 'excel',
  xltx: 'excel',
  csv: 'excel',
  pptx: 'ppt',
  pdf: 'pdf',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  svg: 'image',
  bmp: 'image',
  avif: 'image',
  md: 'markdown',
  markdown: 'markdown',
  txt: 'text',
  html: 'html',
  htm: 'html'
}

/** 中间产物目录：构建/依赖/缓存里的同名文件不算交付物。 */
const INTERMEDIATE_PATH_SEGMENTS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'out',
  '.cache',
  '__pycache__',
  '.tmp',
  'tmp'
])

export const deliverableExtensionOf = (fileName: string): string => {
  const base = fileName.replace(/\\/g, '/').split('/').pop() || ''
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

const isIntermediatePath = (filePath: string): boolean =>
  filePath
    .replace(/\\/g, '/')
    .split('/')
    .some((segment) => INTERMEDIATE_PATH_SEGMENTS.has(segment))

/**
 * 从一轮回复的 artifacts 中挑出成品文件：
 * 只认本轮产出（origin=artifact）、未删除、成品扩展名、非中间目录；
 * 同一路径多次出现只保留最后一次。
 */
export const selectDeliverableFiles = (
  artifacts: readonly AssistantArtifactItem[]
): DeliverableFile[] => {
  const byPath = new Map<string, DeliverableFile>()
  for (const artifact of artifacts) {
    if (artifact.origin !== 'artifact') continue
    if (artifact.operation === 'deleted') continue
    if (artifact.isDirectory) continue
    const fileName = artifact.fileName || artifact.path.replace(/\\/g, '/').split('/').pop() || ''
    const extension = deliverableExtensionOf(fileName)
    const kind = KIND_BY_EXTENSION[extension]
    if (!kind) continue
    if (isIntermediatePath(artifact.path)) continue
    byPath.delete(artifact.path)
    byPath.set(artifact.path, {
      path: artifact.path,
      fileName,
      kind,
      extension,
      applyId: artifact.applyId,
      format: artifact.format
    })
  }
  return [...byPath.values()]
}

export const formatFileSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = units[0]
  for (let index = 1; index < units.length && value >= 1024; index += 1) {
    value /= 1024
    unit = units[index]
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${unit}`
}
