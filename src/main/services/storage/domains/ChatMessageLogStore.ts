import { v4 as uuidv4 } from 'uuid'
import type { ChatMessageLogEntry, ChatMessageLogRecord } from '../../../../shared/types'
import type { SqliteCore } from '../sqlite/SqliteCore'
import {
  jsonStringify,
  parseJsonObject,
  toRequiredNumber,
  toRequiredString
} from '../sqlite/sqliteUtils'

type ChatMessageLogRow = {
  id?: unknown
  partner_id?: unknown
  run_id?: unknown
  seq?: unknown
  entry_json?: unknown
  /** 助手消息的模型推理原文；列表查询不取，只按需懒加载。 */
  reasoning_text?: unknown
  created_at?: unknown
}

/** 列表查询的列：不含 reasoning_text，避免长推理拖慢会话打开。 */
const LOG_COLUMNS_WITHOUT_REASONING =
  'id, partner_id, subagent_id, run_id, seq, entry_json, created_at'

const toMessageLogRecord = (row: ChatMessageLogRow): ChatMessageLogRecord | null => {
  const entry = parseJsonObject<ChatMessageLogEntry>(row.entry_json)
  if (!entry) return null
  const reasoningText =
    typeof row.reasoning_text === 'string' && row.reasoning_text.trim()
      ? row.reasoning_text
      : undefined
  return {
    id: toRequiredString(row.id),
    partnerId: toRequiredString(row.partner_id),
    runId: toRequiredString(row.run_id),
    seq: toRequiredNumber(row.seq),
    entry,
    ...(reasoningText ? { reasoning: reasoningText } : {}),
    createdAt: toRequiredNumber(row.created_at)
  }
}

/** 助手条目的推理原文只存 reasoning_text 列，不进 entry_json。 */
const toReasoningText = (entry: ChatMessageLogEntry): string | null => {
  if (entry.kind !== 'assistant') return null
  const reasoning = entry.reasoning?.trim()
  return reasoning ? reasoning : null
}

const toStoredEntryJson = (entry: ChatMessageLogEntry): string | null => {
  if (entry.kind !== 'assistant' || entry.reasoning === undefined) {
    return jsonStringify(entry)
  }
  const { reasoning: _reasoning, ...stored } = entry
  void _reasoning
  return jsonStringify(stored)
}

export type MessageLogScope = { partnerId: string; subagentId?: string }

export class ChatMessageLogStore {
  public constructor(private readonly sqlite: SqliteCore) {}

  public async appendBatch(input: {
    partnerId: string
    subagentId?: string
    runId: string
    entries: ChatMessageLogEntry[]
    createdAt?: number
  }): Promise<ChatMessageLogRecord[]> {
    return this.appendBatchSync(input)
  }

  public appendBatchSync(input: {
    partnerId: string
    subagentId?: string
    runId: string
    entries: ChatMessageLogEntry[]
    createdAt?: number
  }): ChatMessageLogRecord[] {
    if (input.entries.length === 0) return []
    return this.sqlite.transaction(() => {
      const nextSeqRow = this.sqlite
        .prepare(
          'SELECT COALESCE(MAX(seq), 0) + 1 AS next_seq FROM chat_session_message_log WHERE partner_id = ? AND subagent_id IS ?'
        )
        .get(input.partnerId, input.subagentId || null) as { next_seq?: unknown }
      const startSeq = toRequiredNumber(nextSeqRow.next_seq, 1)
      const insert = this.sqlite.prepare(
        `
        INSERT INTO chat_session_message_log (id, partner_id, subagent_id, run_id, seq, entry_json, reasoning_text, created_at)
        VALUES (@id, @partner_id, @subagent_id, @run_id, @seq, @entry_json, @reasoning_text, @created_at)
      `
      )
      const baseCreatedAt = input.createdAt != null ? input.createdAt : Date.now()
      const records: ChatMessageLogRecord[] = []
      input.entries.forEach((entry, index) => {
        const seq = startSeq + index
        const record: ChatMessageLogRecord = {
          id: uuidv4(),
          partnerId: input.partnerId,
          runId: input.runId,
          seq,
          entry,
          createdAt: baseCreatedAt + index
        }
        insert.run({
          id: record.id,
          partner_id: record.partnerId,
          subagent_id: input.subagentId || null,
          run_id: record.runId,
          seq: record.seq,
          entry_json: toStoredEntryJson(record.entry),
          reasoning_text: toReasoningText(record.entry),
          created_at: record.createdAt
        })
        records.push(record)
      })
      return records
    })
  }

  public async list(partnerId: string, subagentId?: string): Promise<ChatMessageLogRecord[]> {
    const rows = this.sqlite
      .prepare(
        `SELECT ${LOG_COLUMNS_WITHOUT_REASONING} FROM chat_session_message_log WHERE partner_id = ? AND subagent_id IS ? ORDER BY seq ASC`
      )
      .all(partnerId, subagentId || null) as ChatMessageLogRow[]
    return rows
      .map(toMessageLogRecord)
      .filter((record): record is ChatMessageLogRecord => record !== null)
  }

  public async listForModel(partnerId: string, subagentId?: string): Promise<ChatMessageLogRecord[]> {
    return (await this.list(partnerId, subagentId)).filter(record =>
      record.entry.kind !== 'user' || !record.entry.context.displayOnly
    )
  }

  /** 只取指定轮次的记录：命中 (partner_id, seq) 索引，避免为分页解析整段历史。 */
  public async listByPartnerRunIds(
    partnerId: string,
    runIds: readonly string[]
  ): Promise<ChatMessageLogRecord[]> {
    const ids = runIds.map((id) => String(id || '').trim()).filter(Boolean)
    if (ids.length === 0) return []
    const placeholders = ids.map(() => '?').join(', ')
    const rows = this.sqlite
      .prepare(
        `SELECT ${LOG_COLUMNS_WITHOUT_REASONING} FROM chat_session_message_log
         WHERE partner_id = ? AND subagent_id IS NULL AND run_id IN (${placeholders})
         ORDER BY seq ASC`
      )
      .all(partnerId, ...ids) as ChatMessageLogRow[]
    return rows
      .map(toMessageLogRecord)
      .filter((record): record is ChatMessageLogRecord => record !== null)
  }

  /** 该伙伴消息覆盖的本地日起点：按天去重，不解析任何消息内容。 */
  public async listDayStarts(partnerId: string): Promise<number[]> {
    const rows = this.sqlite
      .prepare(
        `SELECT DISTINCT date(created_at / 1000, 'unixepoch', 'localtime') AS day
         FROM chat_session_message_log
         WHERE partner_id = ? AND subagent_id IS NULL
           AND json_extract(entry_json, '$.kind') IN ('user', 'assistant')
         ORDER BY day ASC`
      )
      .all(partnerId) as { day: string }[]
    return rows
      .map((row) => new Date(`${row.day}T00:00:00`).getTime())
      .filter((value) => Number.isFinite(value))
  }

  public async listPage(input: {
    partnerId: string
    subagentId?: string
    limit: number
    beforeSeq?: number
  }): Promise<{ records: ChatMessageLogRecord[]; hasMoreBefore: boolean }> {
    const safeLimit = Math.max(1, Math.min(500, Number(input.limit || 50)))
    const beforeSeq = Number(input.beforeSeq)
    const params = {
      partner_id: input.partnerId,
      subagent_id: input.subagentId || null,
      before: Number.isFinite(beforeSeq) ? Math.floor(beforeSeq) : null,
      limit: safeLimit + 1
    }
    const rows = this.sqlite
      .prepare(
        `
        SELECT ${LOG_COLUMNS_WITHOUT_REASONING} FROM chat_session_message_log
        WHERE partner_id = @partner_id
          AND subagent_id IS @subagent_id
          AND (@before IS NULL OR seq < @before)
        ORDER BY seq DESC
        LIMIT @limit
      `
      )
      .all(params) as ChatMessageLogRow[]
    const hasMoreBefore = rows.length > safeLimit
    const pageRows = rows.slice(0, safeLimit).reverse()
    return {
      records: pageRows
        .map(toMessageLogRecord)
        .filter((record): record is ChatMessageLogRecord => record !== null),
      hasMoreBefore
    }
  }

  public async listByRun(runId: string): Promise<ChatMessageLogRecord[]> {
    const rows = this.sqlite
      .prepare(
        `SELECT ${LOG_COLUMNS_WITHOUT_REASONING} FROM chat_session_message_log WHERE run_id = ? ORDER BY seq ASC`
      )
      .all(runId) as ChatMessageLogRow[]
    return rows
      .map(toMessageLogRecord)
      .filter((record): record is ChatMessageLogRecord => record !== null)
  }

  /**
   * 按记录 id 批量取推理原文：只在轮次快照需要展示推理区时调用，
   * 一次查询覆盖一轮的全部记录；无推理内容的记录不在返回结果里。
   */
  public async listReasoningByRecordIds(
    recordIds: readonly string[]
  ): Promise<Map<string, string>> {
    const ids = recordIds.map((id) => String(id || '').trim()).filter(Boolean)
    const result = new Map<string, string>()
    if (ids.length === 0) return result
    const placeholders = ids.map(() => '?').join(', ')
    const rows = this.sqlite
      .prepare(
        `SELECT id, reasoning_text FROM chat_session_message_log
         WHERE id IN (${placeholders}) AND reasoning_text IS NOT NULL`
      )
      .all(...ids) as Array<{ id?: unknown; reasoning_text?: unknown }>
    for (const row of rows) {
      if (typeof row.id !== 'string' || typeof row.reasoning_text !== 'string') continue
      if (!row.reasoning_text.trim()) continue
      result.set(row.id, row.reasoning_text)
    }
    return result
  }

  public async deleteByPartner(partnerId: string): Promise<void> {
    const safeId = String(partnerId || '').trim()
    if (!safeId) return
    this.sqlite.prepare('DELETE FROM chat_session_message_log WHERE partner_id = ?').run(safeId)
  }
}
