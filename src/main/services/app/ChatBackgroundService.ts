import { nativeImage } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { ChatBackgroundImageState } from '../../../shared/appPreferences'
import { getUserDataPath } from '../../utils/userDataPath'

/**
 * Stores the user's custom chat background inside the app data directory.
 *
 * The picked file is copied (never referenced in place, so deleting the original
 * cannot break the setting), downscaled to a sane ceiling and re-encoded as JPEG:
 * the renderer receives it as a data URL, so the stored size is the memory size.
 */
const DIRECTORY_NAME = 'chat-background'
const FILE_NAME = 'background.jpg'
const MAX_EDGE = 1920
const JPEG_QUALITY = 82

const directoryPath = (): string => path.join(getUserDataPath(), DIRECTORY_NAME)
const filePath = (): string => path.join(directoryPath(), FILE_NAME)

export const readChatBackgroundImage = (): ChatBackgroundImageState | null => {
  try {
    const target = filePath()
    const stat = fs.statSync(target)
    const data = fs.readFileSync(target)
    return {
      dataUrl: `data:image/jpeg;base64,${data.toString('base64')}`,
      revision: Math.round(stat.mtimeMs)
    }
  } catch {
    return null
  }
}

export const importChatBackgroundImage = (sourcePath: string): ChatBackgroundImageState => {
  const image = nativeImage.createFromPath(sourcePath)
  if (image.isEmpty()) throw new Error('The selected file is not a readable image')
  const { width, height } = image.getSize()
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height))
  const stored =
    scale < 1
      ? image.resize({
          width: Math.max(1, Math.round(width * scale)),
          height: Math.max(1, Math.round(height * scale)),
          quality: 'good'
        })
      : image
  fs.mkdirSync(directoryPath(), { recursive: true })
  fs.writeFileSync(filePath(), stored.toJPEG(JPEG_QUALITY))
  const state = readChatBackgroundImage()
  if (!state) throw new Error('Failed to store the selected image')
  return state
}

export const clearChatBackgroundImage = (): void => {
  try {
    fs.rmSync(filePath(), { force: true })
  } catch (error) {
    console.error('[CHAT-BACKGROUND] Failed to remove the stored image:', error)
  }
}
