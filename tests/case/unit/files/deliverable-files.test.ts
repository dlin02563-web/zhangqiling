import { describe, expect, it } from 'vitest'
import {
  formatFileSize,
  selectDeliverableFiles
} from '../../../../src/renderer/src/components/workbench/deliverableFiles'
import type { AssistantArtifactItem } from '../../../../src/renderer/src/components/workbench/types'

const artifact = (partial: Partial<AssistantArtifactItem>): AssistantArtifactItem => ({
  path: '/work/report.docx',
  fileName: 'report.docx',
  origin: 'artifact',
  ...partial
})

describe('selectDeliverableFiles', () => {
  it('keeps deliverable extensions and classifies kinds', () => {
    const files = selectDeliverableFiles([
      artifact({ path: '/work/a.docx', fileName: 'a.docx' }),
      artifact({ path: '/work/b.xlsx', fileName: 'b.xlsx' }),
      artifact({ path: '/work/c.pptx', fileName: 'c.pptx' }),
      artifact({ path: '/work/d.pdf', fileName: 'd.pdf' }),
      artifact({ path: '/work/e.png', fileName: 'e.png' }),
      artifact({ path: '/work/f.md', fileName: 'f.md' })
    ])
    expect(files.map((file) => file.kind)).toEqual([
      'word',
      'excel',
      'ppt',
      'pdf',
      'image',
      'markdown'
    ])
  })

  it('drops code, config, read files, deletions and intermediate paths', () => {
    const files = selectDeliverableFiles([
      artifact({ path: '/work/index.ts', fileName: 'index.ts' }),
      artifact({ path: '/work/config.json', fileName: 'config.json' }),
      artifact({ path: '/work/read.pdf', fileName: 'read.pdf', origin: 'read' }),
      artifact({ path: '/work/gone.pdf', fileName: 'gone.pdf', operation: 'deleted' }),
      artifact({ path: '/work/node_modules/pkg/readme.md', fileName: 'readme.md' }),
      artifact({ path: '/work/dist/out.html', fileName: 'out.html' })
    ])
    expect(files).toEqual([])
  })

  it('dedupes by path keeping the last occurrence', () => {
    const files = selectDeliverableFiles([
      artifact({ path: '/work/a.pdf', fileName: 'a.pdf', operation: 'created' }),
      artifact({ path: '/work/b.pdf', fileName: 'b.pdf', operation: 'created' }),
      artifact({ path: '/work/a.pdf', fileName: 'a.pdf', operation: 'updated' })
    ])
    expect(files.map((file) => file.fileName)).toEqual(['b.pdf', 'a.pdf'])
  })
})

describe('formatFileSize', () => {
  it('formats bytes and larger units', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(2048)).toBe('2.0 KB')
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB')
    expect(formatFileSize(-1)).toBe('')
  })
})
