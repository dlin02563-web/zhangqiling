import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  extractMaterialText,
  isPlainTextMaterialFile,
  isSupportedMaterialFile,
  materialFileExtension
} from '../../../../src/renderer/src/utils/materialText'

const fixtureBytes = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(path.resolve('tests/fixtures/pptgen', name)))

describe('material file support', () => {
  it('recognizes every importable extension regardless of case', () => {
    for (const name of ['a.txt', 'a.md', 'a.docx', 'a.pptx', 'a.pdf', 'A.PDF', 'dir/B.Docx']) {
      expect(isSupportedMaterialFile(name)).toBe(true)
    }
    for (const name of ['a.exe', 'a.doc', 'a.ppt', 'no-extension', 'a.txt.bak']) {
      expect(isSupportedMaterialFile(name)).toBe(false)
    }
  })

  it('separates plain text files from document files', () => {
    expect(isPlainTextMaterialFile('notes.md')).toBe(true)
    expect(isPlainTextMaterialFile('notes.txt')).toBe(true)
    expect(isPlainTextMaterialFile('slides.pptx')).toBe(false)
    expect(materialFileExtension('slides.final.PPTX')).toBe('pptx')
    expect(materialFileExtension('no-extension')).toBe('')
  })
})

describe('material text extraction', () => {
  it('extracts docx paragraphs and joins split runs', async () => {
    const text = await extractMaterialText(fixtureBytes('sample.docx'), 'docx')
    expect(text).toBe('Quarterly Report\n\nRevenue grew steadily.\n\nSecond section')
  })

  it('extracts pptx text slide by slide in numeric slide order', async () => {
    const text = await extractMaterialText(fixtureBytes('sample.pptx'), 'pptx')
    expect(text).toBe(
      'Intro\nFirst point\nSecond point\n\nDetails\nDeep dive\n\nAppendix\nLast page'
    )
  })

  it('extracts the pdf text layer page by page', async () => {
    const text = await extractMaterialText(fixtureBytes('sample.pdf'), 'pdf')
    expect(text).toBe('Hello PDF World\nSecond Page Text')
  })

  it('rejects document extensions it does not handle', async () => {
    await expect(extractMaterialText(new Uint8Array([1, 2, 3]), 'xlsx')).rejects.toThrow()
  })

  it('rejects corrupt document bytes', async () => {
    await expect(
      extractMaterialText(new Uint8Array([1, 2, 3, 4]), 'docx')
    ).rejects.toThrow()
    await expect(
      extractMaterialText(new Uint8Array([1, 2, 3, 4]), 'pptx')
    ).rejects.toThrow()
    await expect(
      extractMaterialText(new Uint8Array([1, 2, 3, 4]), 'pdf')
    ).rejects.toThrow()
  })
})
