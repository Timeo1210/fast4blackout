import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react'
import type {
  AdminAlbum,
  TaskLogLine,
  TaskStatus,
} from '@/services/admin.schema'
import { failureScreenshotKey } from '@/services/admin.schema'
import { makePresignedUrl } from '@/services/minio.api'
import {
  activateAccount,
  checkCookies,
  deleteAccount,
  deleteAlbum,
  getAdminData,
  getTaskLogs,
  queueAlbum,
  retryTask,
  updateCookies,
} from '@/services/admin.api'
import { beforeLoadAuth } from '@/services/auth.api'
import { Layout } from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export const Route = createFileRoute('/admin')({
  component: AdminPage,
  beforeLoad: beforeLoadAuth('/admin'),
})

const ADMIN_QUERY_KEY = ['admin', 'data']

const NEW_ACCOUNT = '__new__'

const STATUS_LABELS: Record<TaskStatus, string> = {
  queued: 'En attente',
  running: 'En cours',
  done: 'Traité',
  failed: 'Erreur',
}

const STATUS_CLASSES: Record<TaskStatus, string> = {
  queued: 'border-amber-600/40 bg-amber-600/10 text-amber-700',
  running: 'border-blue-600/40 bg-blue-600/10 text-blue-700',
  done: 'border-green-600/40 bg-green-600/10 text-green-700',
  failed: 'border-red-600/40 bg-red-600/10 text-red-700',
}

function StatusBadge({ album }: { album: AdminAlbum }) {
  if (!album.task) {
    return <Badge variant="outline">Hors file</Badge>
  }

  const { status } = album.task
  return (
    <Badge variant="outline" className={STATUS_CLASSES[status]}>
      {status === 'running' ? <Loader2 className="animate-spin" /> : null}
      {STATUS_LABELS[status]}
    </Badge>
  )
}

function AdminPage() {
  const queryClient = useQueryClient()
  const refreshAdminData = () =>
    queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEY })

  const adminQuery = useQuery({
    queryKey: ADMIN_QUERY_KEY,
    queryFn: () => getAdminData(),
    // Statuses move on their own as the worker progresses.
    refetchInterval: 5000,
    retry: false,
  })

  if (adminQuery.error) {
    return (
      <Layout className="gap-2">
        <h1 className="text-2xl font-semibold">Administration</h1>
        <p className="text-red-600">{adminQuery.error.message}</p>
      </Layout>
    )
  }

  if (!adminQuery.data) {
    return (
      <Layout className="min-h-screen items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" />
      </Layout>
    )
  }

  return (
    <Layout className="gap-8">
      <h1 className="text-2xl font-semibold">Administration</h1>
      <CookiesSection
        accounts={adminQuery.data.accounts}
        onChanged={refreshAdminData}
      />
      <AddAlbumSection onQueued={refreshAdminData} />
      <AlbumsSection
        albums={adminQuery.data.albums}
        onChanged={refreshAdminData}
      />
    </Layout>
  )
}

function CookiesSection({
  accounts,
  onChanged,
}: {
  accounts: Array<{
    id: string
    name: string
    enabled: boolean
    cooldownUntil: string | null
  }>
  onChanged: () => void
}) {
  // The scraper uses the enabled account; activation keeps a single one enabled,
  // matching get_active_fb_account() in apps/backend/app/core/services/db.py.
  const activeAccount = accounts.find((account) => account.enabled)

  const [selected, setSelected] = useState(activeAccount?.name ?? NEW_ACCOUNT)
  const [newName, setNewName] = useState('')
  const [cookiesJson, setCookiesJson] = useState('')

  // A deleted account must not stay selected, or saving would recreate it.
  const effectiveSelected =
    selected === NEW_ACCOUNT || accounts.some((a) => a.name === selected)
      ? selected
      : (activeAccount?.name ?? NEW_ACCOUNT)

  const isNewAccount = effectiveSelected === NEW_ACCOUNT
  const targetName = isNewAccount ? newName : effectiveSelected

  const updateMutation = useMutation({
    mutationFn: (data: { name: string; cookiesJson: string }) =>
      updateCookies({ data }),
    onSuccess: (result) => {
      setCookiesJson('')
      setNewName('')
      onChanged()
      if (result.check.valid) {
        toast.success(`Cookies enregistrés — ${result.check.detail}`)
      } else {
        toast.warning(
          `Cookies enregistrés mais refusés : ${result.check.detail}`,
        )
      }
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const activateMutation = useMutation({
    mutationFn: (accountId: string) => activateAccount({ data: { accountId } }),
    onSuccess: (result) => {
      onChanged()
      if (result.check.valid) {
        toast.success(`Compte activé — ${result.check.detail}`)
      } else {
        toast.warning(
          `Compte activé mais session refusée : ${result.check.detail}`,
        )
      }
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteAccountMutation = useMutation({
    mutationFn: (accountId: string) => deleteAccount({ data: { accountId } }),
    onSuccess: () => {
      onChanged()
      toast.success('Compte supprimé.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const checkMutation = useMutation({
    mutationFn: () => checkCookies(),
    onSuccess: (result) => {
      if (result.valid) {
        toast.success(result.detail)
      } else {
        toast.error(result.detail)
      }
    },
    onError: (error: Error) => toast.error(error.message),
  })

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Cookies Facebook</h2>

      {accounts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aucun compte enregistré — le scraper utilise le fichier de cookies du
          serveur.
        </p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {accounts.map((account) => (
            <li key={account.id} className="flex items-center gap-2">
              <span className="font-medium">{account.name}</span>
              {account.id === activeAccount?.id ? (
                <Badge
                  variant="outline"
                  className="border-green-600/40 bg-green-600/10 text-green-700"
                >
                  utilisé par le scraper
                </Badge>
              ) : null}
              {account.cooldownUntil ? (
                <span className="text-muted-foreground">
                  en pause jusqu'à{' '}
                  {new Date(account.cooldownUntil).toLocaleString('fr-FR')}
                </span>
              ) : null}

              <div className="ml-auto flex gap-2">
                {account.id === activeAccount?.id ? null : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => activateMutation.mutate(account.id)}
                    disabled={activateMutation.isPending}
                  >
                    Utiliser
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Supprimer le compte « ${account.name} » et ses cookies ?`,
                      )
                    ) {
                      deleteAccountMutation.mutate(account.id)
                    }
                  }}
                  disabled={deleteAccountMutation.isPending}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="account-name">Compte</Label>
        <select
          id="account-name"
          value={effectiveSelected}
          onChange={(event) => setSelected(event.target.value)}
          className="border-input focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs focus-visible:ring-[3px]"
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.name}>
              {account.name}
            </option>
          ))}
          <option value={NEW_ACCOUNT}>➕ Nouveau compte…</option>
        </select>

        {isNewAccount ? (
          <Input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Nom du nouveau compte"
          />
        ) : null}

        <Label htmlFor="cookies-json">
          Cookies (JSON exporté du navigateur)
        </Label>
        <textarea
          id="cookies-json"
          value={cookiesJson}
          onChange={(event) => setCookiesJson(event.target.value)}
          rows={6}
          placeholder='[{"name": "c_user", "value": "...", "domain": ".facebook.com"}]'
          className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-md border bg-transparent px-3 py-2 font-mono text-xs shadow-xs focus-visible:ring-[3px]"
        />
      </div>

      <p className="text-sm text-muted-foreground">
        Les cookies enregistrés remplacent ceux du compte choisi, qui devient
        celui utilisé par le scraper.
      </p>

      <div className="flex gap-2">
        <Button
          onClick={() =>
            updateMutation.mutate({ name: targetName, cookiesJson })
          }
          disabled={
            updateMutation.isPending ||
            !cookiesJson.trim() ||
            !targetName.trim()
          }
        >
          {updateMutation.isPending ? (
            <Loader2 className="animate-spin" />
          ) : null}
          Enregistrer les cookies
        </Button>
        <Button
          variant="outline"
          onClick={() => checkMutation.mutate()}
          disabled={checkMutation.isPending}
        >
          {checkMutation.isPending ? (
            <Loader2 className="animate-spin" />
          ) : null}
          Tester la session
        </Button>
      </div>
    </section>
  )
}

function AddAlbumSection({ onQueued }: { onQueued: () => void }) {
  const [name, setName] = useState('')
  const [facebookUrl, setFacebookUrl] = useState('')

  const mutation = useMutation({
    mutationFn: (data: { name: string; facebookUrl: string }) =>
      queueAlbum({ data }),
    onSuccess: () => {
      setName('')
      setFacebookUrl('')
      onQueued()
      toast.success('Album mis en file — le traitement démarre.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Ajouter un album</h2>

      <div className="flex flex-col gap-2">
        <Label htmlFor="album-name">Nom</Label>
        <Input
          id="album-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="PROJET X WILD"
        />

        <Label htmlFor="album-url">URL Facebook</Label>
        <Input
          id="album-url"
          value={facebookUrl}
          onChange={(event) => setFacebookUrl(event.target.value)}
          placeholder="https://www.facebook.com/media/set?set=oa.123&type=3"
        />
      </div>

      <div>
        <Button
          onClick={() => mutation.mutate({ name, facebookUrl })}
          disabled={mutation.isPending || !name.trim() || !facebookUrl.trim()}
        >
          {mutation.isPending ? <Loader2 className="animate-spin" /> : null}
          Lancer le traitement
        </Button>
      </div>
    </section>
  )
}

function AlbumsSection({
  albums,
  onChanged,
}: {
  albums: Array<AdminAlbum>
  onChanged: () => void
}) {
  const [openTaskId, setOpenTaskId] = useState<number | null>(null)

  const retryMutation = useMutation({
    mutationFn: (taskId: number) => retryTask({ data: { taskId } }),
    onSuccess: () => {
      onChanged()
      toast.success('Album remis en file.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteMutation = useMutation({
    mutationFn: (albumId: number) => deleteAlbum({ data: { albumId } }),
    onSuccess: () => {
      setOpenTaskId(null)
      onChanged()
      toast.success('Album supprimé.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Albums</h2>

      <ul className="flex flex-col divide-y">
        {albums.map((album) => (
          <li key={album.id} className="flex flex-col gap-2 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge album={album} />
              <span className="font-medium">{album.name}</span>
              <span className="text-sm text-muted-foreground">
                #{album.id} · {album.imageCount} photo
                {album.imageCount > 1 ? 's' : ''}
                {album.createdAt
                  ? ` · ${new Date(album.createdAt).toLocaleDateString('fr-FR')}`
                  : ''}
              </span>
              {album.albumUrl ? (
                <a
                  href={album.albumUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm underline text-muted-foreground"
                >
                  Facebook
                </a>
              ) : null}

              <div className="ml-auto flex gap-2">
                {album.task ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setOpenTaskId(
                        openTaskId === album.task!.id ? null : album.task!.id,
                      )
                    }
                  >
                    {openTaskId === album.task.id ? 'Masquer' : 'Logs'}
                  </Button>
                ) : null}

                {album.task && album.task.status !== 'running' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => retryMutation.mutate(album.task!.id)}
                    disabled={retryMutation.isPending}
                  >
                    <RefreshCw />
                    Relancer
                  </Button>
                ) : null}

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Supprimer « ${album.name} » et ses ${album.imageCount} photos ?`,
                      )
                    ) {
                      deleteMutation.mutate(album.id)
                    }
                  }}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>

            {album.task?.lastError ? (
              <p className="text-sm text-red-600">{album.task.lastError}</p>
            ) : null}

            {album.task?.status === 'failed' ? (
              <FailureScreenshot albumId={album.id} />
            ) : null}

            {album.task && openTaskId === album.task.id ? (
              <TaskLogs taskId={album.task.id} onFinished={onChanged} />
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

function FailureScreenshot({ albumId }: { albumId: number }) {
  const [open, setOpen] = useState(false)
  const [missing, setMissing] = useState(false)

  const screenshotQuery = useQuery({
    queryKey: ['admin', 'screenshot', albumId],
    queryFn: () =>
      makePresignedUrl({ data: { objectKey: failureScreenshotKey(albumId) } }),
    enabled: open,
    retry: false,
  })

  if (!open) {
    return (
      <div>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <Camera />
          Voir la capture du navigateur
        </Button>
      </div>
    )
  }

  return (
    <div className="rounded-md border p-3">
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">
          Ce que le navigateur affichait au moment de l'échec
        </span>
        <Button
          size="sm"
          variant="outline"
          className="ml-auto"
          onClick={() => setOpen(false)}
        >
          Masquer
        </Button>
      </div>

      {missing || screenshotQuery.error ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Aucune capture pour cet album — l'échec est peut-être survenu avant
          l'ouverture du navigateur.
        </p>
      ) : screenshotQuery.data ? (
        <img
          src={screenshotQuery.data}
          alt="Capture du navigateur lors de l'échec"
          className="mt-2 w-full rounded border"
          onError={() => setMissing(true)}
        />
      ) : (
        <Loader2 className="mt-2 size-4 animate-spin" />
      )}
    </div>
  )
}

function TaskLogs({
  taskId,
  onFinished,
}: {
  taskId: number
  onFinished: () => void
}) {
  const [lines, setLines] = useState<Array<TaskLogLine>>([])
  const [meta, setMeta] = useState<{
    status: TaskStatus
    live: boolean
    lastError: string | null
  } | null>(null)
  const cursorRef = useRef(0)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let stopped = false
    let timeout: ReturnType<typeof setTimeout> | undefined

    cursorRef.current = 0
    setLines([])
    setMeta(null)

    // A self-terminating chain rather than an interval: the next poll is only
    // scheduled once the previous one came back, and never after the task ends.
    const poll = async () => {
      if (stopped) return

      try {
        const result = await getTaskLogs({
          data: { taskId, since: cursorRef.current },
        })
        if (stopped) return

        cursorRef.current = result.cursor
        if (result.lines.length > 0) {
          setLines((previous) => [...previous, ...result.lines])
        }
        setMeta({
          status: result.status,
          live: result.live,
          lastError: result.last_error,
        })

        if (result.status === 'done' || result.status === 'failed') {
          onFinished()
          return
        }
      } catch (error: any) {
        if (!stopped) toast.error(error.message)
        return
      }

      timeout = setTimeout(poll, 2000)
    }

    poll()

    return () => {
      stopped = true
      if (timeout) clearTimeout(timeout)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'nearest' })
  }, [lines])

  return (
    <div className="rounded-md border bg-muted/40 p-3">
      {meta && !meta.live && lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {meta.status === 'queued'
            ? 'En attente du worker — les logs arriveront dès que le traitement démarre.'
            : 'Pas de logs en mémoire pour ce traitement (le backend a redémarré depuis).'}
        </p>
      ) : null}

      {lines.length > 0 ? (
        <div className="max-h-80 overflow-y-auto font-mono text-xs">
          {lines.map((line) => (
            <div
              key={line.seq}
              className={line.level === 'ERROR' ? 'text-red-600' : undefined}
            >
              <span className="text-muted-foreground">
                {new Date(line.at).toLocaleTimeString('fr-FR')}{' '}
              </span>
              {line.message}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      ) : null}

      {meta ? (
        <p className="mt-2 flex items-center gap-1 text-sm">
          {meta.status === 'done' ? (
            <CheckCircle2 className="size-4 text-green-600" />
          ) : null}
          {meta.status === 'failed' ? (
            <XCircle className="size-4 text-red-600" />
          ) : null}
          {meta.status === 'running' || meta.status === 'queued' ? (
            <Loader2 className="size-4 animate-spin" />
          ) : null}
          {STATUS_LABELS[meta.status]}
        </p>
      ) : null}
    </div>
  )
}
