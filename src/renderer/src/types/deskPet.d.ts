import type { DeskPetSnapshot, DeskPetState } from '../../../shared/deskPet'

export type DeskPetApi = {
  getState: () => Promise<DeskPetSnapshot>
  onState: (cb: (state: DeskPetState) => void) => () => void
  focusMain: () => void
}

declare global {
  interface Window {
    deskPet: DeskPetApi
  }
}
