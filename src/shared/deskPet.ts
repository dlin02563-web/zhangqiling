export type DeskPetState = 'idle' | 'working' | 'completed' | 'failed' | 'waiting_human'

export const DESK_PET_GET_STATE_CHANNEL = 'desk-pet:get-state'
export const DESK_PET_FOCUS_MAIN_CHANNEL = 'desk-pet:focus-main'
export const DESK_PET_STATE_CHANNEL = 'desk-pet:state'

export const DESK_PET_STATES: readonly DeskPetState[] = [
  'idle',
  'working',
  'completed',
  'failed',
  'waiting_human'
]

export type DeskPetStatePayload = {
  state: DeskPetState
}

export type DeskPetSnapshot = {
  state: DeskPetState
  images: Record<DeskPetState, string>
  enabled: boolean
}
