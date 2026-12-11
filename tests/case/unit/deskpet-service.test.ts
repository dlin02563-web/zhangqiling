import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const electronMocks = vi.hoisted(() => {
  const send = vi.fn()
  const listeners = new Map<string, (...args: unknown[]) => void>()
  const windowMethods = {
    on: vi.fn((event: string, listener: (...args: unknown[]) => void) => {
      listeners.set(event, listener)
    }),
    once: vi.fn(),
    loadURL: vi.fn(async () => undefined),
    loadFile: vi.fn(async () => undefined),
    showInactive: vi.fn(),
    destroy: vi.fn(),
    isDestroyed: vi.fn(() => false),
    getBounds: vi.fn(() => ({ x: 1416, y: 716, width: 160, height: 160 })),
    setBounds: vi.fn(),
    setVisibleOnAllWorkspaces: vi.fn(),
    setAlwaysOnTop: vi.fn(),
    webContents: { send, isDestroyed: () => false }
  }
  return {
    send,
    listeners,
    windowMethods,
    lastWindowOptions: null as Record<string, unknown> | null
  }
})

vi.mock('electron', () => {
  const userData = mkdtempSync(join(tmpdir(), 'deskpet-test-'))
  class BrowserWindow {
    public webContents = electronMocks.windowMethods.webContents
    public constructor(options: Record<string, unknown>) {
      electronMocks.lastWindowOptions = options
    }
    public on = electronMocks.windowMethods.on
    public once = electronMocks.windowMethods.once
    public loadURL = electronMocks.windowMethods.loadURL
    public loadFile = electronMocks.windowMethods.loadFile
    public showInactive = electronMocks.windowMethods.showInactive
    public destroy = electronMocks.windowMethods.destroy
    public isDestroyed = electronMocks.windowMethods.isDestroyed
    public getBounds = electronMocks.windowMethods.getBounds
    public setBounds = electronMocks.windowMethods.setBounds
    public setVisibleOnAllWorkspaces = electronMocks.windowMethods.setVisibleOnAllWorkspaces
    public setAlwaysOnTop = electronMocks.windowMethods.setAlwaysOnTop
  }
  return {
    app: {
      isPackaged: false,
      getPath: () => userData
    },
    screen: {
      getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1600, height: 900 } }),
      getDisplayNearestPoint: () => ({ workArea: { x: 0, y: 0, width: 1600, height: 900 } }),
      on: vi.fn(),
      removeListener: vi.fn()
    },
    ipcMain: {
      handle: vi.fn(),
      on: vi.fn(),
      removeHandler: vi.fn(),
      removeAllListeners: vi.fn()
    },
    BrowserWindow
  }
})

import { DeskPetService } from '../../../src/main/services/deskpet/DeskPetService'

describe('DeskPetService', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    electronMocks.send.mockClear()
    electronMocks.listeners.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  const createService = () =>
    new DeskPetService({ enabled: true, getMainWindow: () => null })

  it('creates a 160x160 transparent always-on-top window at the default corner', () => {
    const service = createService()
    service.initialize()
    expect(electronMocks.lastWindowOptions).toMatchObject({
      width: 160,
      height: 160,
      x: 1416,
      y: 716,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      resizable: false,
      skipTaskbar: true,
      show: false
    })
    service.dispose()
  })

  it('pushes working state immediately', () => {
    const service = createService()
    service.initialize()
    service.setState('working')
    expect(service.getState()).toBe('working')
    expect(electronMocks.send).toHaveBeenCalledWith('desk-pet:state', { state: 'working' })
    service.dispose()
  })

  it('returns completed to idle after 8s', () => {
    const service = createService()
    service.initialize()
    service.setState('completed')
    expect(electronMocks.send).toHaveBeenCalledWith('desk-pet:state', { state: 'completed' })
    vi.advanceTimersByTime(8000)
    expect(service.getState()).toBe('idle')
    expect(electronMocks.send).toHaveBeenCalledWith('desk-pet:state', { state: 'idle' })
    service.dispose()
  })

  it('returns failed to idle after 8s, and holds waiting_human', () => {
    const service = createService()
    service.initialize()
    service.setState('failed')
    vi.advanceTimersByTime(7999)
    expect(service.getState()).toBe('failed')
    vi.advanceTimersByTime(1)
    expect(service.getState()).toBe('idle')
    service.setState('waiting_human')
    vi.advanceTimersByTime(30000)
    expect(service.getState()).toBe('waiting_human')
    service.dispose()
  })

  it('a fresh run wins over a held terminal state', () => {
    const service = createService()
    service.initialize()
    service.setState('completed')
    service.setState('working')
    vi.advanceTimersByTime(30000)
    expect(service.getState()).toBe('working')
    service.dispose()
  })

  it('setEnabled(false) destroys the window', () => {
    const service = createService()
    service.initialize()
    service.setEnabled(false)
    expect(electronMocks.windowMethods.destroy).toHaveBeenCalled()
    service.dispose()
  })

  it('persists the moved position (debounced, clamped)', async () => {
    const service = createService()
    service.initialize()
    // The service listens to both 'move' (Linux WM drags) and 'moved'.
    const moved = electronMocks.listeners.get('move') ?? electronMocks.listeners.get('moved')
    expect(moved).toBeDefined()
    electronMocks.windowMethods.getBounds.mockReturnValue({
      x: 500,
      y: 400,
      width: 160,
      height: 160
    })
    moved?.()
    vi.advanceTimersByTime(300)
    const { app } = await import('electron')
    const saved = JSON.parse(
      readFileSync(join(app.getPath('userData'), 'desk-pet.json'), 'utf8')
    ) as { x: number; y: number }
    expect(saved).toEqual({ x: 500, y: 400 })
    service.dispose()
  })
})
