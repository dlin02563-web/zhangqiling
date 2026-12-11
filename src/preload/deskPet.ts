import { contextBridge, ipcRenderer } from 'electron'
import {
  DESK_PET_FOCUS_MAIN_CHANNEL,
  DESK_PET_GET_STATE_CHANNEL,
  DESK_PET_STATE_CHANNEL,
  type DeskPetSnapshot,
  type DeskPetState,
  type DeskPetStatePayload
} from '../shared/deskPet'

/**
 * 桌宠窗口的极简 preload：只暴露桌宠自己的三个方法，不加载主窗口的桥。
 */
export type DeskPetApi = {
  getState: () => Promise<DeskPetSnapshot>
  onState: (cb: (state: DeskPetState) => void) => () => void
  focusMain: () => void
}

const deskPet: DeskPetApi = {
  getState: () => ipcRenderer.invoke(DESK_PET_GET_STATE_CHANNEL),
  onState: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: DeskPetStatePayload): void => {
      cb(payload.state)
    }
    ipcRenderer.on(DESK_PET_STATE_CHANNEL, listener)
    return () => {
      ipcRenderer.removeListener(DESK_PET_STATE_CHANNEL, listener)
    }
  },
  focusMain: () => {
    ipcRenderer.send(DESK_PET_FOCUS_MAIN_CHANNEL)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('deskPet', deskPet)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.deskPet = deskPet
}
