import type { Migration } from './types'

export const deskPetMigration: Migration = {
  version: 27,
  name: 'desk_pet',
  sql: 'ALTER TABLE app_settings ADD COLUMN desk_pet_enabled INTEGER NOT NULL DEFAULT 1;'
}
