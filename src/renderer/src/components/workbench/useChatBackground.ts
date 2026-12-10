import { useEffect, useState, type CSSProperties } from 'react'
import type { ChatBackground } from '../../../../shared/appPreferences'

/**
 * Reads the saved chat-background preference for the message scroll area.
 *
 * ChatPage remounts when the user returns from Settings, so a mount-time read is
 * enough for changes to take effect; the custom image is fetched as a data URL
 * only when the `custom` preset is active.
 */
export const useChatBackground = (): {
  background: ChatBackground
  style: CSSProperties | undefined
} => {
  const [background, setBackground] = useState<ChatBackground>('default')
  const [imageUrl, setImageUrl] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    void window.api
      .appSettingsGet()
      .then((settings) => {
        if (!mounted) return
        const saved = settings.chatBackground ?? 'default'
        setBackground(saved)
        if (saved !== 'custom') return
        void window.api
          .chatBackgroundGet()
          .then((result) => {
            if (mounted) setImageUrl(result.image?.dataUrl ?? null)
          })
          .catch((error) => console.error('Failed to load the custom chat background', error))
      })
      .catch((error) => console.error('Failed to read the chat background preference', error))
    return () => {
      mounted = false
    }
  }, [])

  const style =
    background === 'custom' && imageUrl
      ? ({ '--chat-bg-image': `url("${imageUrl}")` } as CSSProperties)
      : undefined
  return { background, style }
}
