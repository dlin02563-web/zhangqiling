import { normalizeUserFacingError } from '../../utils/userFacingError'
import React, { useEffect, useState } from 'react'
import { Switch, message } from 'antd'
import { useTranslation } from 'react-i18next'
import { updateRendererRoute, appSettingsErrorText } from '../../i18n'
import FileIcon from '../FileIcon'
import type { AppSettings } from '../../../../shared/types'
import { settingsSelectors } from '../../testing/selectors'
import PartnerCacheCleanupModal from './PartnerCacheCleanupModal'
import SettingsGroup, { SettingsRow } from './SettingsGroup'
import SettingsChoiceCards, { type SettingsChoiceOption } from './SettingsChoiceCards'
import {
  ChatBackgroundPreviewAqua,
  ChatBackgroundPreviewCream,
  ChatBackgroundPreviewDawn,
  ChatBackgroundPreviewDefault,
  ChatBackgroundPreviewDots,
  ChatBackgroundPreviewGraphite,
  ChatBackgroundPreviewMist,
  LanguagePreviewChinese,
  LanguagePreviewEnglish,
  LanguagePreviewSystem,
  ThemePreviewDark,
  ThemePreviewLight,
  ThemePreviewSystem
} from './SettingsChoicePreviews'
import type { ChatBackgroundImageState } from '../../../../shared/appPreferences'
import { useAppearance } from '../../contexts/AppearanceContext'

const GeneralSettingsPanel: React.FC = () => {
  const { t } = useTranslation()
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [openingLogDirectory, setOpeningLogDirectory] = useState(false)
  const [cacheCleanupOpen, setCacheCleanupOpen] = useState(false)
  const [customBackgroundImage, setCustomBackgroundImage] =
    useState<ChatBackgroundImageState | null>(null)
  const [pickingBackgroundImage, setPickingBackgroundImage] = useState(false)
  const appearance = useAppearance()

  useEffect(() => {
    void window.api
      .appSettingsGet()
      .then(setSettings)
      .catch(() => message.error(t(($) => $.settings.couldNotLoadNotificationSettings)))
    void window.api
      .chatBackgroundGet()
      .then((result) => setCustomBackgroundImage(result.image))
      .catch(() => setCustomBackgroundImage(null))
  }, [t])

  const updateNotifications = async (enabled: boolean): Promise<void> => {
    if (!settings || saving) return
    const previous = settings
    const next = { ...settings, systemNotificationsEnabled: enabled }
    setSettings(next)
    setSaving(true)
    try {
      const response = await window.api.appSettingsSave({ systemNotificationsEnabled: enabled })
      if (!response.success)
        throw new Error(
          normalizeUserFacingError(response.error, '') || t(($) => $.common.couldNotSave)
        )
      setSettings(response.settings || next)
    } catch (error) {
      setSettings(previous)
      message.error(
        error instanceof Error
          ? normalizeUserFacingError(error.message)
          : t(($) => $.settings.couldNotSaveNotificationSettings)
      )
    } finally {
      setSaving(false)
    }
  }

  const updateDeskPet = async (enabled: boolean): Promise<void> => {
    if (!settings || saving) return
    const previous = settings
    const next = { ...settings, deskPetEnabled: enabled }
    setSettings(next)
    setSaving(true)
    try {
      const response = await window.api.appSettingsSave({ deskPetEnabled: enabled })
      if (!response.success)
        throw new Error(
          normalizeUserFacingError(response.error, '') || t(($) => $.common.couldNotSave)
        )
      setSettings(response.settings || next)
    } catch (error) {
      setSettings(previous)
      message.error(
        error instanceof Error
          ? normalizeUserFacingError(error.message)
          : t(($) => $.common.couldNotSave)
      )
    } finally {
      setSaving(false)
    }
  }

  const updatePreference = async (patch: Partial<AppSettings>): Promise<void> => {
    if (!settings || saving) return
    setSaving(true)
    try {
      const response = await window.api.appSettingsSave(patch)
      if (!response.success || !response.settings)
        throw new Error(
          response.errorCode
            ? appSettingsErrorText(response.errorCode)
            : normalizeUserFacingError(response.error, '') || t(($) => $.preferences.saveFailed)
        )
      setSettings(response.settings)
      updateRendererRoute(response.settings.serviceRoute)
      if (patch.language) message.info(t(($) => $.preferences.restartRequired))
    } catch (error) {
      message.error(
        error instanceof Error
          ? normalizeUserFacingError(error.message)
          : t(($) => $.preferences.saveFailed)
      )
    } finally {
      setSaving(false)
    }
  }

  const pickCustomBackground = async (): Promise<void> => {
    if (pickingBackgroundImage || saving) return
    setPickingBackgroundImage(true)
    try {
      const result = await window.api.chatBackgroundPick()
      if (result.canceled) return
      if (!result.success) {
        message.error(t(($) => $.preferences.chatBackgroundImportFailed))
        return
      }
      setCustomBackgroundImage(result.image)
      await updatePreference({ chatBackground: 'custom' })
    } catch {
      message.error(t(($) => $.preferences.chatBackgroundImportFailed))
    } finally {
      setPickingBackgroundImage(false)
    }
  }

  const chatBackgroundOptions: SettingsChoiceOption<AppSettings['chatBackground']>[] = [
    {
      value: 'default',
      label: t(($) => $.preferences.chatBackgroundDefault),
      preview: <ChatBackgroundPreviewDefault />
    },
    {
      value: 'cream',
      label: t(($) => $.preferences.chatBackgroundCream),
      preview: <ChatBackgroundPreviewCream />
    },
    {
      value: 'mist',
      label: t(($) => $.preferences.chatBackgroundMist),
      preview: <ChatBackgroundPreviewMist />
    },
    {
      value: 'aqua',
      label: t(($) => $.preferences.chatBackgroundAqua),
      preview: <ChatBackgroundPreviewAqua />
    },
    {
      value: 'graphite',
      label: t(($) => $.preferences.chatBackgroundGraphite),
      preview: <ChatBackgroundPreviewGraphite />
    },
    {
      value: 'dawn',
      label: t(($) => $.preferences.chatBackgroundDawn),
      preview: <ChatBackgroundPreviewDawn />
    },
    {
      value: 'dots',
      label: t(($) => $.preferences.chatBackgroundDots),
      preview: <ChatBackgroundPreviewDots />
    }
  ]

  const openErrorLogDirectory = async (): Promise<void> => {
    if (openingLogDirectory) return
    setOpeningLogDirectory(true)
    try {
      const response = await window.api.errorLogOpenDirectory()
      if (!response.success)
        throw new Error(
          normalizeUserFacingError(response.error, '') ||
            t(($) => $.settings.couldNotOpenTheLogDirectory)
        )
    } catch (error) {
      message.error(
        error instanceof Error
          ? normalizeUserFacingError(error.message)
          : t(($) => $.settings.couldNotOpenTheLogDirectory)
      )
    } finally {
      setOpeningLogDirectory(false)
    }
  }

  const themeOptions: SettingsChoiceOption<AppSettings['theme']>[] = [
    {
      value: 'system',
      label: t(($) => $.preferences.system),
      preview: <ThemePreviewSystem />
    },
    {
      value: 'light',
      label: t(($) => $.preferences.themeLight),
      preview: <ThemePreviewLight />
    },
    {
      value: 'dark',
      label: t(($) => $.preferences.themeDark),
      preview: <ThemePreviewDark />
    }
  ]

  // 说明文案跟着选中项走：用户不必再从三句里猜「现在这句是在说哪个选项」。
  const themeDescription =
    (settings?.theme ?? 'system') === 'light'
      ? t(($) => $.preferences.themeDescriptionLight)
      : (settings?.theme ?? 'system') === 'dark'
        ? t(($) => $.preferences.themeDescriptionDark)
        : t(($) => $.preferences.themeDescriptionSystem)

  const languageOptions: SettingsChoiceOption<AppSettings['language']>[] = [
    {
      value: 'system',
      label: t(($) => $.preferences.system),
      preview: <LanguagePreviewSystem />
    },
    {
      value: 'zh-CN',
      label: t(($) => $.preferences.simplifiedChinese),
      preview: <LanguagePreviewChinese />
    },
    {
      value: 'en',
      label: t(($) => $.preferences.english),
      preview: <LanguagePreviewEnglish />
    }
  ]

  return (
    <section
      className="nc-settings-general h-full overflow-y-auto"
      data-testid={settingsSelectors.generalPanel}
      aria-label={t(($) => $.settings.generalSettings)}
    >
      <SettingsGroup title={t(($) => $.settings.visualStyle)}>
        <SettingsRow title={t(($) => $.preferences.theme)} description={themeDescription}>
          <SettingsChoiceCards
            label={t(($) => $.preferences.theme)}
            value={settings?.theme ?? 'system'}
            disabled={!settings || saving}
            testIdPrefix="settings-theme"
            options={themeOptions}
            onChange={(theme) => {
              appearance.setPreference(theme)
              void updatePreference({ theme })
            }}
          />
        </SettingsRow>
        <SettingsRow
          title={t(($) => $.preferences.chatBackground)}
          description={t(($) => $.preferences.chatBackgroundDescription)}
        >
          <SettingsChoiceCards
            label={t(($) => $.preferences.chatBackground)}
            value={settings?.chatBackground ?? 'default'}
            disabled={!settings || saving}
            testIdPrefix="settings-chat-background"
            options={chatBackgroundOptions}
            onChange={(chatBackground) => void updatePreference({ chatBackground })}
          />
        </SettingsRow>
        <SettingsRow
          title={t(($) => $.preferences.customBackground)}
          description={
            settings?.chatBackground === 'custom' && customBackgroundImage
              ? t(($) => $.preferences.customBackgroundActive)
              : customBackgroundImage
                ? t(($) => $.preferences.customBackgroundDescription)
                : t(($) => $.preferences.customBackgroundEmpty)
          }
        >
          <div className="flex items-center gap-2">
            {customBackgroundImage ? (
              <img
                src={customBackgroundImage.dataUrl}
                alt=""
                className="h-[38px] w-[56px] rounded-[5px] border border-[var(--notion-line)] object-cover"
              />
            ) : null}
            <button
              type="button"
              className="nc-no-drag nc-settings-action"
              onClick={() => void pickCustomBackground()}
              disabled={!settings || saving || pickingBackgroundImage}
              data-testid="settings-chat-background-pick"
            >
              {customBackgroundImage
                ? t(($) => $.preferences.replaceBackgroundImage)
                : t(($) => $.preferences.chooseBackgroundImage)}
            </button>
            {settings && settings.chatBackground !== 'default' ? (
              <button
                type="button"
                className="nc-no-drag nc-settings-action"
                onClick={() => void updatePreference({ chatBackground: 'default' })}
                disabled={saving}
                data-testid="settings-chat-background-restore"
              >
                {t(($) => $.preferences.restoreBackgroundDefault)}
              </button>
            ) : null}
          </div>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={t(($) => $.settings.applicationPreferences)}>
        <SettingsRow
          title={t(($) => $.preferences.language)}
          description={t(($) => $.preferences.languageDescription)}
        >
          <SettingsChoiceCards
            label={t(($) => $.preferences.language)}
            value={settings?.language ?? 'system'}
            disabled={!settings || saving}
            testIdPrefix="settings-language"
            options={languageOptions}
            onChange={(language) => void updatePreference({ language })}
          />
        </SettingsRow>
        <SettingsRow
          title={t(($) => $.settings.aiTaskNotifications)}
          description={t(($) => $.settings.sendDesktopNotificationsWhenAiTasksSucceedFailOr)}
        >
          <Switch
            checked={settings?.systemNotificationsEnabled ?? true}
            loading={!settings || saving}
            onChange={(enabled) => void updateNotifications(enabled)}
            data-testid={settingsSelectors.systemNotificationsSwitch}
            aria-label={t(($) => $.settings.aiTaskNotifications)}
          />
        </SettingsRow>
        <SettingsRow
          title={t(($) => $.settings.deskPet)}
          description={t(($) => $.settings.deskPetDescription)}
        >
          <Switch
            checked={settings?.deskPetEnabled ?? false}
            loading={!settings || saving}
            onChange={(enabled) => void updateDeskPet(enabled)}
            data-testid="settings-desk-pet-switch"
            aria-label={t(($) => $.settings.deskPet)}
          />
        </SettingsRow>
        <SettingsRow
          title={t(($) => $.editors.officeDiffWps)}
          description={t(($) => $.editors.officeDiffWpsDescription)}
        >
          <Switch
            checked={settings?.openOfficeDiffInWps ?? false}
            disabled={!settings || saving}
            data-testid="settings-office-diff-wps"
            aria-label={t(($) => $.editors.officeDiffWps)}
            onChange={(enabled) => void updatePreference({ openOfficeDiffInWps: enabled })}
          />
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={t(($) => $.settings.dataAndDiagnostics)}>
        <SettingsRow
          title={t(($) => $.settings.errorLog)}
          description={t(($) => $.settings.runtimeAndIndexingErrorsAreLoggedLocallyShareApp)}
        >
          <button
            type="button"
            className="nc-no-drag nc-settings-action"
            onClick={() => void openErrorLogDirectory()}
            disabled={openingLogDirectory}
            data-testid={settingsSelectors.errorLogOpenDirectoryButton}
            aria-label={t(($) => $.settings.openErrorLogDirectory)}
            title={t(($) => $.settings.openErrorLogDirectory)}
          >
            <FileIcon kind="directory" expanded className="h-4 w-4" />
            <span>{t(($) => $.settings.open)}</span>
          </button>
        </SettingsRow>
        <SettingsRow
          title={t(($) => $.settings.partnerCache)}
          description={t(($) => $.settings.freeDiskSpaceByPartnerContentTypeAndDate)}
        >
          <button
            type="button"
            data-testid={settingsSelectors.cacheCleanupOpen}
            onClick={() => setCacheCleanupOpen(true)}
            className="nc-no-drag nc-settings-action"
          >
            {t(($) => $.settings.manageCache)}
          </button>
        </SettingsRow>
      </SettingsGroup>
      <PartnerCacheCleanupModal
        open={cacheCleanupOpen}
        onClose={() => setCacheCleanupOpen(false)}
      />
    </section>
  )
}

export default GeneralSettingsPanel
