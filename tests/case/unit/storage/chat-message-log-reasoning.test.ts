import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { SqliteCore } from '../../../../src/main/services/storage/sqlite/SqliteCore'
import { PartnerStore } from '../../../../src/main/services/storage/domains/PartnerStore'
import { ChatMessageLogStore } from '../../../../src/main/services/storage/domains/ChatMessageLogStore'
import type { ChatMessageLogEntry } from '../../../../src/shared/types'

const PARTNER_ID = 'partner-log-reasoning'

const assistantEntry = (reasoning?: string): ChatMessageLogEntry => ({
  kind: 'assistant',
  content: '已完成',
  toolCalls: [],
  ...(reasoning !== undefined ? { reasoning } : {})
})

const userEntry = (text: string): ChatMessageLogEntry => ({
  kind: 'user',
  content: text,
  input: text,
  context: { selectedReferences: [], attachments: [] }
})

describe('chat message log reasoning', () => {
  let root: string
  let sqlite: SqliteCore
  let logs: ChatMessageLogStore

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'chat-log-reasoning-'))
    sqlite = new SqliteCore(path.join(root, 'app.sqlite'))
    sqlite.initialize()
    const partners = new PartnerStore(sqlite)
    await partners.savePartner({
      id: PARTNER_ID,
      name: PARTNER_ID,
      avatar_shape: 'circle',
      avatar_color: 'blue',
      pinned: false,
      created_at: Date.now(),
      updated_at: Date.now()
    } as never)
    logs = new ChatMessageLogStore(sqlite)
  })

  afterEach(async () => {
    sqlite.close()
    await fs.rm(root, { recursive: true, force: true })
  })

  it('stores reasoning in reasoning_text and keeps it out of entry_json', async () => {
    const records = await logs.appendBatch({
      partnerId: PARTNER_ID,
      runId: 'run-1',
      entries: [assistantEntry('先想一想再回答')]
    })
    const row = sqlite
      .prepare('SELECT entry_json, reasoning_text FROM chat_session_message_log WHERE id = ?')
      .get(records[0].id) as { entry_json: string; reasoning_text: string | null }
    expect(JSON.parse(row.entry_json)).not.toHaveProperty('reasoning')
    expect(row.reasoning_text).toBe('先想一想再回答')
  })

  it('keeps list queries free of reasoning and loads it only on demand', async () => {
    const [withReasoning, withoutReasoning] = await logs.appendBatch({
      partnerId: PARTNER_ID,
      runId: 'run-1',
      entries: [assistantEntry('推理原文'), assistantEntry()]
    })
    const listed = await logs.listByRun('run-1')
    expect(listed).toHaveLength(2)
    expect(listed[0].reasoning).toBeUndefined()
    expect(listed[1].reasoning).toBeUndefined()

    const byIds = await logs.listReasoningByRecordIds([withReasoning.id, withoutReasoning.id])
    expect(byIds.get(withReasoning.id)).toBe('推理原文')
    expect(byIds.has(withoutReasoning.id)).toBe(false)
    expect(await logs.listReasoningByRecordIds([])).toEqual(new Map())
  })

  it('treats blank reasoning as absent and tolerates rows without reasoning', async () => {
    await logs.appendBatch({
      partnerId: PARTNER_ID,
      runId: 'run-1',
      entries: [userEntry('你好'), assistantEntry('   ')]
    })
    const listed = await logs.listByRun('run-1')
    expect(listed).toHaveLength(2)
    expect(listed.every((record) => record.reasoning === undefined)).toBe(true)
    const raw = sqlite
      .prepare(
        'SELECT COUNT(*) AS count FROM chat_session_message_log WHERE reasoning_text IS NOT NULL'
      )
      .get() as { count: number }
    expect(raw.count).toBe(0)
  })
})
