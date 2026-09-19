import { createServerFn } from '@tanstack/react-start'
import {
  accountIdSchema,
  albumIdSchema,
  queueAlbumSchema,
  taskIdSchema,
  taskLogsSchema,
  updateCookiesSchema,
} from './admin.schema'
import type {
  AdminAccount,
  AdminAlbum,
  TaskLogLine,
  TaskStatus,
} from './admin.schema'
import { getSupabaseServerClient } from '@/lib/supabase'

/**
 * Admin access is an allowlist of emails in ADMIN_EMAILS. With the variable
 * unset nobody is an admin, so a missing deploy config locks the page rather
 * than opening it.
 */
async function requireAdmin() {
  const { data } = await getSupabaseServerClient().auth.getUser()
  const email = data.user?.email?.toLowerCase()

  const allowed = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)

  if (!email || !allowed.includes(email)) {
    throw new Error('Cette page est réservée aux administrateurs.')
  }

  return email
}

/** Calls the backend server-side, so the backend token never reaches the browser. */
async function callBackend(path: string, init?: RequestInit) {
  const response = await fetch(`${process.env.BACKEND_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.BACKEND_TOKEN}`,
      ...init?.headers,
    },
  })

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      payload?.detail ?? `Le backend a répondu ${response.status}.`,
    )
  }

  return payload
}

export const getAdminData = createServerFn().handler(async () => {
  await requireAdmin()
  const supabase = getSupabaseServerClient()

  const [albumsResult, tasksResult, accountsResult] = await Promise.all([
    supabase
      .from('albums')
      .select('id, name, album_url, created_at, images(count)')
      .order('id', { ascending: false })
      .limit(100),
    supabase
      .from('tasks')
      .select('id, album_id, status, last_error')
      .order('id', { ascending: false }),
    supabase
      .from('fb_accounts')
      .select('id, name, enabled, cooldown_until, created_at')
      .order('created_at'),
  ])

  if (albumsResult.error) throw new Error(albumsResult.error.message)
  if (tasksResult.error) throw new Error(tasksResult.error.message)
  if (accountsResult.error) throw new Error(accountsResult.error.message)

  // Tasks come back newest first, so the first one seen for an album is its latest.
  const latestTaskByAlbum = new Map<number, (typeof tasksResult.data)[number]>()
  for (const task of tasksResult.data) {
    if (!latestTaskByAlbum.has(task.album_id)) {
      latestTaskByAlbum.set(task.album_id, task)
    }
  }

  const albums: Array<AdminAlbum> = albumsResult.data.map((album) => {
    const task = latestTaskByAlbum.get(album.id)
    return {
      id: album.id,
      name: album.name,
      albumUrl: album.album_url,
      createdAt: album.created_at,
      imageCount:
        (album.images as unknown as Array<{ count: number }>)[0]?.count ?? 0,
      task: task
        ? {
            id: task.id,
            status: task.status as TaskStatus,
            lastError: task.last_error,
          }
        : null,
    }
  })

  const accounts: Array<AdminAccount> = accountsResult.data.map((account) => ({
    id: account.id,
    name: account.name,
    enabled: account.enabled,
    cooldownUntil: account.cooldown_until,
    createdAt: account.created_at,
  }))

  return { albums, accounts }
})

export const queueAlbum = createServerFn({ method: 'POST' })
  .inputValidator(queueAlbumSchema)
  .handler(async ({ data }) => {
    await requireAdmin()

    const payload = await callBackend('/api/admin/albums', {
      method: 'POST',
      body: JSON.stringify({ name: data.name, facebook_url: data.facebookUrl }),
    })

    return payload.data as { album: { id: number }; task: { id: number } }
  })

export const getTaskLogs = createServerFn()
  .inputValidator(taskLogsSchema)
  .handler(async ({ data }) => {
    await requireAdmin()

    const payload = await callBackend(
      `/api/admin/tasks/${data.taskId}/logs?since=${data.since}`,
    )

    return payload.data as {
      status: TaskStatus
      last_error: string | null
      live: boolean
      lines: Array<TaskLogLine>
      cursor: number
    }
  })

export const retryTask = createServerFn({ method: 'POST' })
  .inputValidator(taskIdSchema)
  .handler(async ({ data }) => {
    await requireAdmin()
    await callBackend(`/api/admin/tasks/${data.taskId}/retry`, {
      method: 'POST',
    })
  })

export const deleteAlbum = createServerFn({ method: 'POST' })
  .inputValidator(albumIdSchema)
  .handler(async ({ data }) => {
    await requireAdmin()
    await callBackend(`/api/admin/albums/${data.albumId}`, { method: 'DELETE' })
  })

export const updateCookies = createServerFn({ method: 'POST' })
  .inputValidator(updateCookiesSchema)
  .handler(async ({ data }) => {
    await requireAdmin()

    let cookies: unknown
    try {
      cookies = JSON.parse(data.cookiesJson)
    } catch {
      throw new Error("Ce n'est pas du JSON valide.")
    }

    if (!Array.isArray(cookies) || cookies.length === 0) {
      throw new Error('Le JSON doit être un tableau de cookies non vide.')
    }
    if (
      !cookies.every(
        (cookie) =>
          cookie &&
          typeof cookie === 'object' &&
          'name' in cookie &&
          'value' in cookie,
      )
    ) {
      throw new Error(
        'Chaque cookie doit avoir au moins les champs "name" et "value".',
      )
    }

    const payload = await callBackend('/api/admin/cookies', {
      method: 'POST',
      body: JSON.stringify({ name: data.name, cookies }),
    })

    return payload.data as { check: { valid: boolean; detail: string } }
  })

export const activateAccount = createServerFn({ method: 'POST' })
  .inputValidator(accountIdSchema)
  .handler(async ({ data }) => {
    await requireAdmin()

    const payload = await callBackend(
      `/api/admin/cookies/${data.accountId}/activate`,
      { method: 'POST' },
    )

    return payload.data as { check: { valid: boolean; detail: string } }
  })

export const deleteAccount = createServerFn({ method: 'POST' })
  .inputValidator(accountIdSchema)
  .handler(async ({ data }) => {
    await requireAdmin()
    await callBackend(`/api/admin/cookies/${data.accountId}`, {
      method: 'DELETE',
    })
  })

export const checkCookies = createServerFn({ method: 'POST' }).handler(
  async () => {
    await requireAdmin()

    const payload = await callBackend('/api/admin/cookies/check', {
      method: 'POST',
    })

    return payload.data as { valid: boolean; detail: string }
  },
)
