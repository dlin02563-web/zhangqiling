import { app, BrowserWindow, ipcMain, screen } from 'electron'
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  DESK_PET_FOCUS_MAIN_CHANNEL,
  DESK_PET_GET_STATE_CHANNEL,
  DESK_PET_STATE_CHANNEL,
  DESK_PET_STATES,
  type DeskPetSnapshot,
  type DeskPetState
} from '../../../shared/deskPet'

export type DeskPetServiceDeps = {
  enabled: boolean
  getMainWindow: () => BrowserWindow | null
  /** Development renderer URL (ELECTRON_RENDERER_URL); unset in packaged builds. */
  developmentRendererUrl?: string
}

const WINDOW_WIDTH = 160
const WINDOW_HEIGHT = 160
const TERMINAL_STATE_HOLD_MS = 8_000
const MOVE_SAVE_DEBOUNCE_MS = 300
const POSITION_FILE_NAME = 'desk-pet.json'
const IMAGE_FILE_NAMES: Record<DeskPetState, string> = {
  idle: 'idle.png',
  working: 'working.png',
  completed: 'completed.png',
  failed: 'failed.png',
  waiting_human: 'waiting_human.png'
}

type StoredPosition = {
  x: number
  y: number
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** Clamp a point into a display work area, keeping the whole window visible. */
const clampToWorkArea = (x: number, y: number, workArea: Electron.Rectangle): StoredPosition => ({
  x: Math.min(
    Math.max(x, workArea.x),
    Math.max(workArea.x, workArea.x + workArea.width - WINDOW_WIDTH)
  ),
  y: Math.min(
    Math.max(y, workArea.y),
    Math.max(workArea.y, workArea.y + workArea.height - WINDOW_HEIGHT)
  )
})

export class DeskPetService {
  private readonly deps: DeskPetServiceDeps
  private window: BrowserWindow | null = null
  private state: DeskPetState = 'idle'
  private enabled: boolean
  private terminalTimer: NodeJS.Timeout | null = null
  private moveSaveTimer: NodeJS.Timeout | null = null
  private disposed = false

  public constructor(deps: DeskPetServiceDeps) {
    this.deps = deps
    this.enabled = deps.enabled
    ipcMain.handle(DESK_PET_GET_STATE_CHANNEL, () => this.getSnapshot())
    ipcMain.on(DESK_PET_FOCUS_MAIN_CHANNEL, () => {
      this.focusMainWindow()
    })
    screen.on('display-metrics-changed', () => {
      this.reclampToCurrentDisplay()
    })
  }

  public getWindow(): BrowserWindow | null {
    return this.window
  }

  public getState(): DeskPetState {
    return this.state
  }

  /** Create the pet window when enabled; no-op when disabled or already created. */
  public initialize(): void {
    if (this.disposed || !this.enabled || this.window) return
    this.createWindow()
  }

  /** Apply a settings toggle at runtime: create on enable, destroy on disable. */
  public setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (this.disposed) return
    if (enabled) this.initialize()
    else this.destroyWindow()
  }

  public setState(next: DeskPetState): void {
    if (this.disposed) return
    this.clearTerminalTimer()
    // A fresh run always wins over a held terminal state.
    this.state = next
    this.pushState()
    if (next === 'completed' || next === 'failed') {
      this.terminalTimer = setTimeout(() => {
        this.terminalTimer = null
        if (this.state === next) this.setState('idle')
      }, TERMINAL_STATE_HOLD_MS)
      // A held terminal state must not keep the process alive on its own.
      this.terminalTimer.unref?.()
    }
  }

  public dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.clearTerminalTimer()
    if (this.moveSaveTimer) {
      clearTimeout(this.moveSaveTimer)
      this.moveSaveTimer = null
    }
    ipcMain.removeHandler(DESK_PET_GET_STATE_CHANNEL)
    ipcMain.removeAllListeners(DESK_PET_FOCUS_MAIN_CHANNEL)
    screen.removeListener('display-metrics-changed', this.reclampToCurrentDisplay)
    this.destroyWindow()
  }

  private getSnapshot(): DeskPetSnapshot {
    return {
      state: this.state,
      images: this.readImages(),
      enabled: this.enabled
    }
  }

  private readImages(): Record<DeskPetState, string> {
    // Resolve relative to the built main bundle (out/main), not
    // app.getAppPath(): when the built output is launched directly
    // (`electron out/main/index.js`) the app path is out/main and the
    // resources dir would be missed. Packaged builds use resourcesPath.
    const dir = app.isPackaged
      ? join(process.resourcesPath, 'desk-pet')
      : join(__dirname, '..', '..', 'resources', 'desk-pet')
    const loaded = new Map<DeskPetState, string>()
    for (const state of DESK_PET_STATES) {
      const file = join(dir, IMAGE_FILE_NAMES[state])
      try {
        if (existsSync(file))
          loaded.set(state, `data:image/png;base64,${readFileSync(file).toString('base64')}`)
      } catch {
        // A missing or unreadable image must never break the pet window.
      }
    }
    // Fall back to any image that did load, preferring idle; with nothing on
    // disk the renderer gets empty strings and shows its own placeholder.
    const fallback = loaded.get('idle') ?? loaded.values().next().value ?? ''
    const images = {} as Record<DeskPetState, string>
    for (const state of DESK_PET_STATES) images[state] = loaded.get(state) ?? fallback
    return images
  }

  private pushState(): void {
    if (!this.window || this.window.isDestroyed() || this.window.webContents.isDestroyed()) return
    this.window.webContents.send(DESK_PET_STATE_CHANNEL, { state: this.state })
  }

  private focusMainWindow(): void {
    const mainWindow = this.deps.getMainWindow()
    if (!mainWindow || mainWindow.isDestroyed()) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }

  private clearTerminalTimer(): void {
    if (this.terminalTimer) {
      clearTimeout(this.terminalTimer)
      this.terminalTimer = null
    }
  }

  private getPositionFilePath(): string {
    return join(app.getPath('userData'), POSITION_FILE_NAME)
  }

  private readStoredPosition(): StoredPosition | null {
    try {
      const raw = JSON.parse(readFileSync(this.getPositionFilePath(), 'utf8')) as unknown
      if (
        raw &&
        typeof raw === 'object' &&
        isFiniteNumber((raw as StoredPosition).x) &&
        isFiniteNumber((raw as StoredPosition).y)
      ) {
        return { x: (raw as StoredPosition).x, y: (raw as StoredPosition).y }
      }
    } catch {
      // Corrupt or missing position file: fall back to the default corner.
    }
    return null
  }

  private savePosition(x: number, y: number): void {
    try {
      const file = this.getPositionFilePath()
      mkdirSync(join(app.getPath('userData')), { recursive: true })
      writeFileSync(file, JSON.stringify({ x, y }), 'utf8')
    } catch {
      // Position persistence is best-effort; a failed write must not break the window.
    }
  }

  /** Clamp a DIP position into the work area of the display containing it. */
  private clampPosition(x: number, y: number): StoredPosition {
    const display = screen.getDisplayNearestPoint({ x, y })
    return clampToWorkArea(x, y, display.workArea)
  }

  private defaultPosition(): StoredPosition {
    const { workArea } = screen.getPrimaryDisplay()
    return {
      x: workArea.x + workArea.width - WINDOW_WIDTH - 24,
      y: workArea.y + workArea.height - WINDOW_HEIGHT - 24
    }
  }

  private createWindow(): void {
    const stored = this.readStoredPosition()
    const start = stored ? this.clampPosition(stored.x, stored.y) : this.defaultPosition()
    const window = new BrowserWindow({
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
      x: start.x,
      y: start.y,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      resizable: false,
      skipTaskbar: true,
      show: false,
      webPreferences: {
        preload: join(__dirname, '../preload/deskPet.js'),
        sandbox: false
      }
    })
    this.window = window
    if (process.platform === 'darwin') {
      window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
      window.setAlwaysOnTop(true, 'floating')
    }
    window.on('closed', () => {
      if (this.window === window) this.window = null
    })
    // 'moved' fires on macOS/Windows when a drag ends; on Linux a
    // window-manager drag only emits 'move' (verified with Electron 39
    // under Openbox: 'move' fires per step, 'moved' never fires), so
    // listen to both — the 300ms debounce coalesces the stream either way.
    const handleMove = (): void => {
      if (window.isDestroyed()) return
      if (this.moveSaveTimer) clearTimeout(this.moveSaveTimer)
      this.moveSaveTimer = setTimeout(() => {
        this.moveSaveTimer = null
        if (window.isDestroyed()) return
        const bounds = window.getBounds()
        const clamped = this.clampPosition(bounds.x, bounds.y)
        this.savePosition(clamped.x, clamped.y)
      }, MOVE_SAVE_DEBOUNCE_MS)
    }
    window.on('move', handleMove)
    window.on('moved', handleMove)
    this.loadPage(window)
    window.once('ready-to-show', () => {
      // Never steal focus, including on autostart.
      if (!window.isDestroyed()) window.showInactive()
    })
  }

  /** The desk-pet page is a separate renderer entry (src/renderer/desk-pet.html). */
  private loadPage(window: BrowserWindow): void {
    if (this.deps.developmentRendererUrl) {
      void window.loadURL(`${this.deps.developmentRendererUrl}/desk-pet.html`)
      return
    }
    void window.loadFile(join(__dirname, '../renderer/desk-pet.html'))
  }

  private destroyWindow(): void {
    this.clearTerminalTimer()
    if (this.window && !this.window.isDestroyed()) this.window.destroy()
    this.window = null
  }

  /**
   * Re-clamp after display/DPI changes (Windows mixed-DPI drift): positions
   * are stored and read in DIP, so re-clamping against the current work
   * areas and re-setting bounds corrects any drift.
   */
  private readonly reclampToCurrentDisplay = (): void => {
    const window = this.window
    if (!window || window.isDestroyed()) return
    const bounds = window.getBounds()
    const clamped = this.clampPosition(bounds.x, bounds.y)
    if (clamped.x !== bounds.x || clamped.y !== bounds.y) {
      try {
        window.setBounds({ ...bounds, x: clamped.x, y: clamped.y })
      } catch {
        // A failed correction leaves the window where it is; next move re-clamps.
      }
    }
  }
}
