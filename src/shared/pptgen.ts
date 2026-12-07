export const PPTGEN_CREATE_JOB = 'pptgen:create-job'
export const PPTGEN_GET_JOB = 'pptgen:get-job'
export const PPTGEN_ASSEMBLE = 'pptgen:assemble'

export const PPTGEN_JOBS_PATH = '/api/v1/ppt/jobs'

export type PptGenStyle = 'dark' | 'light' | 'gold'

export type PptGenCreateRequest = {
  topic: string
  material: string
  pages: number
  style: PptGenStyle
}

export type PptGenCreateResult =
  | { status: 'started'; jobId: string; total: number }
  | { status: 'error'; error: string }

export type PptGenPage = {
  index: number
  role: string
  title: string
  svg: string
}

export type PptGenJobResult =
  | {
      status: 'running' | 'done' | 'failed'
      jobId: string
      total: number
      done: number
      error?: string
      pages: PptGenPage[]
    }
  | { status: 'error'; error: string }

export type PptGenAssembleRequest = {
  topic: string
  pages: { svg: string }[]
}

export type PptGenAssembleResult =
  | { success: true; filePath: string; fileName: string }
  | { success: false; error: string }
