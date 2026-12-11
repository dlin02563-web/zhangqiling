import { App, Tooltip } from 'antd'
import React, { useEffect, useState } from 'react'
import {
  HiOutlineArrowDownTray,
  HiOutlineDocumentText,
  HiOutlineEye,
  HiOutlineFolderOpen,
  HiOutlineGlobeAlt,
  HiOutlinePhoto,
  HiOutlinePresentationChartBar,
  HiOutlineTableCells
} from 'react-icons/hi2'
import { t } from '../../i18n'
import { workbenchSelectors } from '../../testing/selectors'
import { formatFileSize, type DeliverableFile, type DeliverableKind } from './deliverableFiles'
import type { WorkbenchFileRef } from './types'

type DeliverableCardsProps = {
  messageId: string
  files: DeliverableFile[]
  onPreview: (file: WorkbenchFileRef) => void
}

const KIND_STYLE: Record<
  DeliverableKind,
  { icon: React.ReactNode; tileClassName: string; label: () => string }
> = {
  word: {
    icon: <HiOutlineDocumentText className="h-5 w-5" />,
    tileClassName: 'bg-[var(--notion-blue-bg)] text-[var(--notion-blue)]',
    label: () => t(($) => $.workbench.deliverableWord)
  },
  excel: {
    icon: <HiOutlineTableCells className="h-5 w-5" />,
    tileClassName: 'bg-[var(--notion-green-bg)] text-[var(--notion-green)]',
    label: () => t(($) => $.workbench.deliverableExcel)
  },
  ppt: {
    icon: <HiOutlinePresentationChartBar className="h-5 w-5" />,
    tileClassName: 'bg-[var(--notion-warning-bg)] text-[var(--notion-warning-text)]',
    label: () => t(($) => $.workbench.deliverablePpt)
  },
  pdf: {
    icon: <HiOutlineDocumentText className="h-5 w-5" />,
    tileClassName: 'bg-[var(--notion-red-bg)] text-[var(--notion-red)]',
    label: () => t(($) => $.workbench.deliverablePdf)
  },
  image: {
    icon: <HiOutlinePhoto className="h-5 w-5" />,
    tileClassName: 'bg-[var(--notion-purple-bg)] text-[var(--notion-purple)]',
    label: () => t(($) => $.workbench.deliverableImage)
  },
  markdown: {
    icon: <HiOutlineDocumentText className="h-5 w-5" />,
    tileClassName: 'bg-[var(--notion-surface)] text-[var(--notion-text-soft)]',
    label: () => t(($) => $.workbench.deliverableMarkdown)
  },
  text: {
    icon: <HiOutlineDocumentText className="h-5 w-5" />,
    tileClassName: 'bg-[var(--notion-surface)] text-[var(--notion-text-soft)]',
    label: () => t(($) => $.workbench.deliverableText)
  },
  html: {
    icon: <HiOutlineGlobeAlt className="h-5 w-5" />,
    tileClassName: 'bg-[var(--notion-blue-bg)] text-[var(--notion-blue)]',
    label: () => t(($) => $.workbench.deliverableHtml)
  }
}

const DeliverableCard: React.FC<{
  messageId: string
  file: DeliverableFile
  onPreview: (file: WorkbenchFileRef) => void
}> = ({ messageId, file, onPreview }) => {
  const { message } = App.useApp()
  const [size, setSize] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const style = KIND_STYLE[file.kind]

  useEffect(() => {
    let cancelled = false
    void window.api
      .fileStat(file.path)
      .then((result) => {
        if (!cancelled && result.success && typeof result.size === 'number') {
          setSize(result.size)
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [file.path])

  const preview = (): void =>
    onPreview({
      path: file.path,
      fileName: file.fileName,
      origin: 'artifact',
      applyId: file.applyId,
      format: file.format
    })

  const saveAs = async (): Promise<void> => {
    if (saving) return
    setSaving(true)
    try {
      const result = await window.api.saveFileAs(file.path)
      if (!result.success) {
        void message.error(result.error || t(($) => $.workbench.saveAsFailed))
      } else if (!result.canceled && result.path) {
        void message.success(t(($) => $.workbench.savedTo, { value1: result.path }))
      }
    } catch {
      void message.error(t(($) => $.workbench.saveAsFailed))
    } finally {
      setSaving(false)
    }
  }

  const reveal = async (): Promise<void> => {
    const result = await window.api.revealPath(file.path)
    if (!result.success) {
      void message.error(result.error || t(($) => $.common.operationFailed))
    }
  }

  const meta = [style.label(), size !== null ? formatFileSize(size) : '']
    .filter(Boolean)
    .join(' · ')

  const actionClassName =
    'inline-flex h-7 items-center gap-1 rounded-[6px] px-2 text-xs font-medium text-[var(--notion-text-soft)] transition-colors duration-200 hover:bg-[var(--notion-surface)] hover:text-[var(--notion-text)] disabled:opacity-50'

  return (
    <div
      data-testid={`${workbenchSelectors.assistantTurnArtifactPrefix}-${messageId}-${file.fileName}`}
      className="group/deliverable flex min-w-0 items-center gap-3 rounded-[10px] border border-[var(--notion-line-strong)] bg-[var(--notion-page)] px-3.5 py-3 transition-colors duration-200 hover:bg-[var(--notion-surface-sunken)]"
    >
      <button
        type="button"
        onClick={preview}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
        aria-label={`${t(($) => $.common.preview)} ${file.fileName}`}
      >
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] ${style.tileClassName}`}
          aria-hidden
        >
          {style.icon}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-medium leading-5 text-[var(--notion-text)]">
            {file.fileName}
          </span>
          <span className="mt-0.5 block text-xs leading-4 text-[var(--notion-text-faint)]">
            {meta}
          </span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-0.5">
        <Tooltip title={t(($) => $.common.preview)}>
          <button type="button" onClick={preview} className={actionClassName}>
            <HiOutlineEye className="h-4 w-4" />
            <span className="hidden sm:inline">{t(($) => $.common.preview)}</span>
          </button>
        </Tooltip>
        <Tooltip title={t(($) => $.workbench.saveAs)}>
          <button
            type="button"
            onClick={() => void saveAs()}
            disabled={saving}
            className={actionClassName}
          >
            <HiOutlineArrowDownTray className="h-4 w-4" />
            <span className="hidden sm:inline">{t(($) => $.workbench.saveAs)}</span>
          </button>
        </Tooltip>
        <Tooltip title={t(($) => $.workbench.showInFolder)}>
          <button
            type="button"
            onClick={() => void reveal()}
            className={actionClassName}
            aria-label={t(($) => $.workbench.showInFolder)}
          >
            <HiOutlineFolderOpen className="h-4 w-4" />
          </button>
        </Tooltip>
      </div>
    </div>
  )
}

const DeliverableCards: React.FC<DeliverableCardsProps> = ({ messageId, files, onPreview }) => {
  if (files.length === 0) return null
  return (
    <div data-testid={`${workbenchSelectors.assistantTurnArtifactPrefix}-${messageId}`}>
      <div className="mb-2 text-xs font-medium text-[var(--notion-text-faint)]">
        {t(($) => $.workbench.deliverableFiles)}
      </div>
      <div className="grid gap-2">
        {files.map((file) => (
          <DeliverableCard
            key={file.path}
            messageId={messageId}
            file={file}
            onPreview={onPreview}
          />
        ))}
      </div>
    </div>
  )
}

export default React.memo(DeliverableCards)
