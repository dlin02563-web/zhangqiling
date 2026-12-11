export type AppSettingsErrorCode =
  | 'invalid_language'
  | 'invalid_service_route'
  | 'invalid_index_speed'
  | 'invalid_theme'
  | 'invalid_chat_background'
  | 'invalid_notification_setting'
  | 'invalid_desk_pet_setting'

export class AppSettingsError extends Error {
  public constructor(public readonly code: AppSettingsErrorCode) {
    super(code)
  }
}
