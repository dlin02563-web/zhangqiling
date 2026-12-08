import { DOMParser } from '@xmldom/xmldom'
import JSZip from 'jszip'
import mammoth from 'mammoth'

/** Material files that are read as UTF-8 text verbatim. */
export const PLAIN_TEXT_MATERIAL_EXTENSIONS: readonly string[] = ['txt', 'md']

/** Material files whose body text is extracted before filling the material box. */
export const DOCUMENT_MATERIAL_EXTENSIONS: readonly string[] = ['docx', 'pptx', 'pdf']

const SUPPORTED_MATERIAL_EXTENSIONS: readonly string[] = [
  ...PLAIN_TEXT_MATERIAL_EXTENSIONS,
  ...DOCUMENT_MATERIAL_EXTENSIONS
]

/** Lowercase extension (without the dot) of a file path, or '' when it has none. */
export function materialFileExtension(filePath: string): string {
  const match = /\.([A-Za-z0-9]+)$/.exec(filePath.trim())
  return match ? match[1].toLowerCase() : ''
}

export function isSupportedMaterialFile(filePath: string): boolean {
  return SUPPORTED_MATERIAL_EXTENSIONS.includes(materialFileExtension(filePath))
}

export function isPlainTextMaterialFile(filePath: string): boolean {
  return PLAIN_TEXT_MATERIAL_EXTENSIONS.includes(materialFileExtension(filePath))
}

/** Collapse blank-line runs and trailing spaces so extracted text reads like the source. */
function cleanMaterialText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

export async function extractDocxText(bytes: Uint8Array): Promise<string> {
  // Mammoth's Node build reads `buffer` while its browser build reads
  // `arrayBuffer`; passing both keeps one call working in the app and in tests.
  // The declared input union accepts either field alone, hence the cast.
  const input = { arrayBuffer: toArrayBuffer(bytes), buffer: bytes } as unknown as Parameters<
    typeof mammoth.extractRawText
  >[0]
  const result = await mammoth.extractRawText(input)
  return cleanMaterialText(result.value)
}

export async function extractPptxText(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes)
  const slides = Object.keys(zip.files)
    .map((name) => {
      const match = /^ppt\/slides\/slide(\d+)\.xml$/.exec(name)
      return match ? { name, order: Number(match[1]) } : null
    })
    .filter((entry): entry is { name: string; order: number } => entry !== null)
    .sort((a, b) => a.order - b.order)
  const parser = new DOMParser()
  const slideTexts: string[] = []
  for (const slide of slides) {
    const file = zip.file(slide.name)
    if (!file) continue
    const document = parser.parseFromString(await file.async('string'), 'text/xml')
    const paragraphs = document.getElementsByTagName('a:p')
    const lines: string[] = []
    for (let i = 0; i < paragraphs.length; i++) {
      const runs = paragraphs[i].getElementsByTagName('a:t')
      let line = ''
      for (let j = 0; j < runs.length; j++) line += runs[j].textContent ?? ''
      if (line.trim()) lines.push(line)
    }
    if (lines.length > 0) slideTexts.push(lines.join('\n'))
  }
  return cleanMaterialText(slideTexts.join('\n\n'))
}

type PdfjsModule = typeof import('pdfjs-dist/legacy/build/pdf.mjs')

let pdfjsPromise: Promise<PdfjsModule> | null = null

function loadPdfjs(): Promise<PdfjsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
      if (typeof window !== 'undefined' && !pdfjs.GlobalWorkerOptions.workerSrc) {
        const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default
      }
      return pdfjs
    })()
  }
  return pdfjsPromise
}

export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await loadPdfjs()
  const document = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise
  try {
    const pageTexts: string[] = []
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      let text = ''
      for (const item of content.items) {
        if (!('str' in item)) continue
        text += item.str
        text += item.hasEOL ? '\n' : ' '
      }
      pageTexts.push(text)
    }
    return cleanMaterialText(pageTexts.join('\n'))
  } finally {
    await document.destroy()
  }
}

/**
 * Extract the body text of a .docx/.pptx/.pdf material file.
 * Throws on unreadable files and on extensions outside the document set.
 */
export async function extractMaterialText(bytes: Uint8Array, extension: string): Promise<string> {
  switch (extension.toLowerCase()) {
    case 'docx':
      return extractDocxText(bytes)
    case 'pptx':
      return extractPptxText(bytes)
    case 'pdf':
      return extractPdfText(bytes)
    default:
      throw new Error(`Unsupported material extension: ${extension}`)
  }
}
