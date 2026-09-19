import { z } from 'zod'

export const queueAlbumSchema = z.object({
  name: z.string().min(1, 'Le nom est obligatoire'),
  facebookUrl: z.url('URL Facebook invalide'),
})
export type queueAlbumSchema = z.infer<typeof queueAlbumSchema>

export const taskLogsSchema = z.object({
  taskId: z.number(),
  since: z.number().default(0),
})
export type taskLogsSchema = z.infer<typeof taskLogsSchema>

export const taskIdSchema = z.object({
  taskId: z.number(),
})
export type taskIdSchema = z.infer<typeof taskIdSchema>

export const albumIdSchema = z.object({
  albumId: z.number(),
})
export type albumIdSchema = z.infer<typeof albumIdSchema>

export const accountIdSchema = z.object({
  accountId: z.string().min(1),
})
export type accountIdSchema = z.infer<typeof accountIdSchema>

export const updateCookiesSchema = z.object({
  name: z.string().min(1, 'Le nom du compte est obligatoire'),
  // The raw JSON exported from the browser extension, parsed server-side so the
  // error message can point at what is wrong with it.
  cookiesJson: z.string().min(1, 'Colle le JSON des cookies'),
})
export type updateCookiesSchema = z.infer<typeof updateCookiesSchema>

export type TaskStatus = 'queued' | 'running' | 'done' | 'failed'

/**
 * Where the backend stores the browser capture of an album's last failure.
 * Mirrors failure_screenshot_key() in apps/backend/app/core/services/minio.py.
 */
export const failureScreenshotKey = (albumId: number) =>
  `debug/album-${albumId}/last-failure.png`

export type AdminAlbum = {
  id: number
  name: string
  albumUrl: string | null
  createdAt: string | null
  imageCount: number
  task: {
    id: number
    status: TaskStatus
    lastError: string | null
  } | null
}

export type AdminAccount = {
  id: string
  name: string
  enabled: boolean
  cooldownUntil: string | null
  createdAt: string
}

export type TaskLogLine = {
  seq: number
  at: string
  level: string
  message: string
}
