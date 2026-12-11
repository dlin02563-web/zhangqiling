import type { Migration } from './types'

export const messageReasoningMigration: Migration = {
  version: 27,
  name: 'message_reasoning',
  sql: 'ALTER TABLE chat_session_message_log ADD COLUMN reasoning_text TEXT;'
}
