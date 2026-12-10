import { Menu, nativeImage, Tray } from 'electron'

export type AppTrayDeps = {
  /** Dedicated small tray icon asset path (32px PNG). */
  iconPath: string
  /** Full-size app icon used when the tray icon asset cannot be loaded. */
  fallbackIconPath: string
  /** Show and focus the main window, recreating it when it no longer exists. */
  showMainWindow: () => void
  /** Run the regular shutdown flow (flush renderer state, then quit). */
  requestQuit: () => void
}

// 32px (2x the 16px tray slot) stays crisp on scaled Windows displays;
// Windows scales it down to the tray slot size.
const TRAY_ICON_SIZE = 32

/**
 * Windows system tray presence. On Windows the main window hides into the
 * tray instead of closing, so the tray is the way back in — and its menu is
 * the only window-level way to really quit. Other platforms keep their
 * existing window behavior and never create a tray.
 */
export class AppTray {
  private tray: Tray | undefined

  constructor(private readonly deps: AppTrayDeps) {}

  public get isStarted(): boolean {
    return this.tray !== undefined
  }

  /** Create the tray icon. Idempotent; a no-op outside Windows. */
  public start(): void {
    if (process.platform !== 'win32' || this.tray) return
    let icon = nativeImage.createFromPath(this.deps.iconPath)
    if (icon.isEmpty()) {
      // A missing asset yields an empty image and a blank tray slot; fall
      // back to the full-size app icon rather than showing nothing.
      console.warn(`[tray] tray icon failed to load: ${this.deps.iconPath}`)
      icon = nativeImage.createFromPath(this.deps.fallbackIconPath)
    }
    icon = icon.resize({ width: TRAY_ICON_SIZE, height: TRAY_ICON_SIZE })
    const tray = new Tray(icon)
    tray.setToolTip('张起灵')
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: '打开张起灵', click: () => this.deps.showMainWindow() },
        { type: 'separator' },
        { label: '退出', click: () => this.deps.requestQuit() }
      ])
    )
    tray.on('click', () => this.deps.showMainWindow())
    this.tray = tray
  }

  public dispose(): void {
    this.tray?.destroy()
    this.tray = undefined
  }
}
