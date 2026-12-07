import { ipcMain } from 'electron'
import {
  PPTGEN_ASSEMBLE,
  PPTGEN_CREATE_JOB,
  PPTGEN_GET_JOB,
  type PptGenAssembleRequest,
  type PptGenAssembleResult,
  type PptGenCreateRequest,
  type PptGenCreateResult,
  type PptGenJobResult
} from '../../shared/pptgen'
import type { StorageService } from '../services/storage/StorageService'
import { assemblePpt, createPptJob, getPptJob } from '../services/pptgen/PptGenService'

export function registerPptGenHandlers(storageService: StorageService): void {
  ipcMain.handle(
    PPTGEN_CREATE_JOB,
    async (_event, request: PptGenCreateRequest): Promise<PptGenCreateResult> =>
      createPptJob(request)
  )
  ipcMain.handle(
    PPTGEN_GET_JOB,
    async (_event, jobId: string): Promise<PptGenJobResult> => getPptJob(String(jobId || ''))
  )
  ipcMain.handle(
    PPTGEN_ASSEMBLE,
    async (_event, request: PptGenAssembleRequest): Promise<PptGenAssembleResult> =>
      assemblePpt(storageService, request)
  )
}
