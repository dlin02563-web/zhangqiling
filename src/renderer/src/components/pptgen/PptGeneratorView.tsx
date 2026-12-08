import { t } from '../../i18n'
import { useEffect, useRef, useState } from 'react'
import { App as AntdApp, Button, Input, Segmented, Select } from 'antd'
import { HiOutlinePresentationChartBar } from 'react-icons/hi2'
import type { PptGenPage, PptGenStyle } from '../../../../shared/pptgen'
import {
  extractMaterialText,
  isPlainTextMaterialFile,
  isSupportedMaterialFile,
  materialFileExtension
} from '../../utils/materialText'
import ViewToolbar from '../workbench/ViewToolbar'

type Phase =
  | { kind: 'idle' }
  | { kind: 'running'; total: number; done: number; pages: PptGenPage[] }
  | { kind: 'assembling'; pages: PptGenPage[] }
  | { kind: 'done'; filePath: string; fileName: string; pages: PptGenPage[] }
  | { kind: 'failed'; message: string }

const PAGE_OPTIONS = Array.from({ length: 11 }, (_, i) => ({
  value: 6 + i,
  label: String(6 + i)
}))

const POLL_INTERVAL_MS = 2500

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export default function PptGeneratorView() {
  const { message } = AntdApp.useApp()
  const [topic, setTopic] = useState('')
  const [material, setMaterial] = useState('')
  const [pageCount, setPageCount] = useState(10)
  const [style, setStyle] = useState<PptGenStyle>('dark')
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const runTokenRef = useRef(0)

  useEffect(() => {
    return () => {
      runTokenRef.current += 1
    }
  }, [])

  const busy = phase.kind === 'running' || phase.kind === 'assembling'

  const importMaterial = async () => {
    const pick = await window.api.pickFile()
    if (pick.canceled || !pick.path) return
    if (!isSupportedMaterialFile(pick.path)) {
      message.error(t(($) => $.pptgen.importUnsupported))
      return
    }
    try {
      const bytes = await window.api.readFile(pick.path)
      if (isPlainTextMaterialFile(pick.path)) {
        setMaterial(new TextDecoder('utf-8').decode(bytes))
        return
      }
      const text = await extractMaterialText(bytes, materialFileExtension(pick.path))
      if (!text) {
        message.error(t(($) => $.pptgen.importFailed))
        return
      }
      setMaterial(text)
    } catch {
      message.error(t(($) => $.pptgen.importFailed))
    }
  }

  const failWith = (error: string) => {
    setPhase({
      kind: 'failed',
      message:
        error === 'signed_out' ? t(($) => $.pptgen.signedOut) : t(($) => $.pptgen.unavailable)
    })
  }

  const startGeneration = async () => {
    const trimmedTopic = topic.trim()
    const trimmedMaterial = material.trim()
    if (!trimmedTopic) {
      message.error(t(($) => $.pptgen.topicRequired))
      return
    }
    const token = (runTokenRef.current += 1)
    const current = () => runTokenRef.current === token
    setPhase({ kind: 'running', total: pageCount, done: 0, pages: [] })
    const created = await window.api.pptGenCreateJob({
      topic: trimmedTopic,
      material: trimmedMaterial,
      pages: pageCount,
      style
    })
    if (!current()) return
    if (created.status === 'error') {
      failWith(created.error)
      return
    }
    setPhase({ kind: 'running', total: created.total, done: 0, pages: [] })
    for (;;) {
      await wait(POLL_INTERVAL_MS)
      if (!current()) return
      const job = await window.api.pptGenGetJob(created.jobId)
      if (!current()) return
      if (job.status === 'error') {
        failWith(job.error)
        return
      }
      if (job.status === 'failed') {
        setPhase({ kind: 'failed', message: t(($) => $.pptgen.failed) })
        return
      }
      if (job.status === 'running') {
        setPhase({ kind: 'running', total: job.total, done: job.done, pages: job.pages })
        continue
      }
      // done: assemble the PPTX in the main process and save it to the workspace
      setPhase({ kind: 'assembling', pages: job.pages })
      const assembled = await window.api.pptGenAssemble({
        topic: trimmedTopic,
        pages: job.pages.map((page) => ({ svg: page.svg }))
      })
      if (!current()) return
      if (!assembled.success) {
        setPhase({ kind: 'failed', message: t(($) => $.pptgen.assembleFailed) })
        return
      }
      setPhase({
        kind: 'done',
        filePath: assembled.filePath,
        fileName: assembled.fileName,
        pages: job.pages
      })
      return
    }
  }

  const pages: PptGenPage[] =
    phase.kind === 'running' || phase.kind === 'assembling' || phase.kind === 'done'
      ? phase.pages
      : []

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--notion-canvas)]">
      <ViewToolbar
        title={t(($) => $.pptgen.title)}
        icon={
          <HiOutlinePresentationChartBar
            className="h-[18px] w-[18px] text-[var(--notion-text-soft)]"
            aria-hidden="true"
          />
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[880px] flex-col gap-5 px-6 py-6">
          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-[var(--notion-text)]">
              {t(($) => $.pptgen.topic)}
            </span>
            <Input
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              placeholder={t(($) => $.pptgen.topicPlaceholder)}
              disabled={busy}
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[var(--notion-text)]">
                {t(($) => $.pptgen.material)}
              </span>
              <Button size="small" onClick={() => void importMaterial()} disabled={busy}>
                {t(($) => $.pptgen.importFile)}
              </Button>
            </span>
            <Input.TextArea
              value={material}
              onChange={(event) => setMaterial(event.target.value)}
              placeholder={t(($) => $.pptgen.materialPlaceholder)}
              rows={10}
              disabled={busy}
            />
          </label>

          <div className="flex flex-wrap items-end gap-6">
            <label className="flex flex-col gap-2">
              <span className="text-[13px] font-medium text-[var(--notion-text)]">
                {t(($) => $.pptgen.pages)}
              </span>
              <Select
                value={pageCount}
                onChange={setPageCount}
                options={PAGE_OPTIONS}
                disabled={busy}
                style={{ width: 96 }}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-[13px] font-medium text-[var(--notion-text)]">
                {t(($) => $.pptgen.style)}
              </span>
              <Segmented<PptGenStyle>
                value={style}
                onChange={setStyle}
                disabled={busy}
                options={[
                  { value: 'dark', label: t(($) => $.pptgen.styleDark) },
                  { value: 'light', label: t(($) => $.pptgen.styleLight) },
                  { value: 'gold', label: t(($) => $.pptgen.styleGold) }
                ]}
              />
            </label>
            <Button
              type="primary"
              onClick={() => void startGeneration()}
              loading={busy}
              disabled={busy}
            >
              {busy ? t(($) => $.pptgen.generating) : t(($) => $.pptgen.generate)}
            </Button>
          </div>

          {phase.kind === 'running' ? (
            <div className="text-[13px] text-[var(--notion-text-soft)]">
              {t(($) => $.pptgen.progress, { done: phase.done, total: phase.total })}
            </div>
          ) : null}
          {phase.kind === 'assembling' ? (
            <div className="text-[13px] text-[var(--notion-text-soft)]">
              {t(($) => $.pptgen.assembling)}
            </div>
          ) : null}

          {phase.kind === 'failed' ? (
            <div className="flex items-center gap-3">
              <span className="text-[13px] text-[var(--notion-red)]">{phase.message}</span>
              <Button size="small" onClick={() => void startGeneration()}>
                {t(($) => $.pptgen.retry)}
              </Button>
            </div>
          ) : null}

          {phase.kind === 'done' ? (
            <div className="flex flex-col gap-2 rounded-md border border-[var(--notion-line)] bg-[var(--notion-surface-sunken)] px-4 py-3">
              <div className="text-[13px] font-medium text-[var(--notion-text)]">
                {t(($) => $.pptgen.doneTitle)}
              </div>
              <div className="text-[13px] text-[var(--notion-text-soft)]">
                {t(($) => $.pptgen.savedAs, { name: phase.fileName })}
              </div>
              <div className="flex gap-2">
                <Button
                  type="primary"
                  size="small"
                  onClick={() => void window.api.openPath(phase.filePath)}
                >
                  {t(($) => $.pptgen.openFile)}
                </Button>
                <Button size="small" onClick={() => void startGeneration()}>
                  {t(($) => $.pptgen.regenerate)}
                </Button>
              </div>
            </div>
          ) : null}

          {pages.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {pages.map((page) => (
                <figure key={page.index} className="flex flex-col gap-1.5">
                  <img
                    className="w-full rounded border border-[var(--notion-line)]"
                    src={`data:image/svg+xml;utf8,${encodeURIComponent(page.svg)}`}
                    alt={t(($) => $.pptgen.pageAlt, { index: page.index })}
                  />
                  <figcaption className="truncate text-[12px] text-[var(--notion-text-soft)]">
                    {page.index}. {page.title}
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
