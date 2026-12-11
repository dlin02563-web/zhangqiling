import type { ChatMessageLogRecord } from './types'

export const normalizeThoughtText = (value: string): string =>
  String(value || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()

/** The same public progress text shown in the assistant's process area. */
export function* assistantProcessTextInLog(
  records: readonly Pick<ChatMessageLogRecord, 'entry' | 'seq' | 'createdAt'>[]
) {
  let thinkingOpen = false
  for (const record of records) {
    const { entry } = record
    if (entry.kind === 'annotation') {
      if (entry.eventType === 'thinking_started') thinkingOpen = true
      else if (entry.eventType === 'thinking_completed') thinkingOpen = false
    } else if (entry.kind === 'assistant' && thinkingOpen) {
      const text = normalizeThoughtText(entry.content)
      if (text) yield { record, text }
    }
  }
}

/**
 * Yields persisted model reasoning attached to assistant log entries.
 * Reasoning lives in the reasoning_text column (never in entry_json) and is
 * only loaded with the run snapshot; entries without reasoning yield nothing,
 * so old data renders exactly as before.
 */
export function* assistantReasoningInLog(
  records: readonly Pick<ChatMessageLogRecord, 'entry' | 'seq' | 'createdAt' | 'reasoning'>[]
) {
  for (const record of records) {
    if (record.entry.kind !== 'assistant') continue
    const text = normalizeThoughtText(record.reasoning ?? '')
    if (text) yield { record, text }
  }
}
