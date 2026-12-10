import type { Migration } from './types'

export const chatBackgroundMigration: Migration = {
  version: 26,
  name: 'chat_background',
  sql: "ALTER TABLE app_settings ADD COLUMN chat_background TEXT NOT NULL DEFAULT 'default';"
}
