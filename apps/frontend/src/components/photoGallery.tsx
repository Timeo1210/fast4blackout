import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Download,
  EyeOff,
  Focus,
  Grid,
  House,
  InfoIcon,
  LayoutList,
  UserCheck,
} from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { useUserDeviceMobile } from '@/hooks/useUserDeviceMobile'
import { PhotoCard } from '@/components/photoCard'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

export type ViewMode = 'grid' | 'column'
export type SelectionMode = 'none' | 'download' | 'training'

export interface Photo {
  id: string | number
  image_url: string
  confidence: number
  face_dimension: {
    height: number
    width: number
    x: number
    y: number
  }
}

interface PhotoGalleryProps {
  photos: Array<Photo>
  albumTitle?: string

  onConfirmFace: (photoId: string | number, isConfirmed: boolean) => void

  onDownloadSelected?: (
    selectedPhotoIds: Array<string | number>,
    trainingPhotoIds: Array<string | number>,
  ) => void

  onValidateTrainingSelection?: (
    trainingPhotoIds: Array<string | number>,
  ) => void

  noUi?: boolean
  defaultIsFacesEmphasized?: boolean
  parentGetSelection?: (photoIds: Set<string | number>) => void
  defaultSelectAll?: boolean

  showAlbumPhotos?: boolean
  handleToggleAlbumPhotos?: (value: boolean) => void
  emptyMessage?: string
}

export const PhotoGallery = ({
  photos,
  albumTitle,
  onConfirmFace,
  onDownloadSelected,
  onValidateTrainingSelection,
  noUi = false,
  defaultIsFacesEmphasized = false,
  parentGetSelection = (_) => {},
  defaultSelectAll = false,
  showAlbumPhotos = false,
  handleToggleAlbumPhotos,
  emptyMessage,
}: PhotoGalleryProps) => {
  const userDeviceMobile = useUserDeviceMobile()

  const [selection, setSelection] = useState<{
    selectedPhotos: Set<string | number>
    trainingPhotos: Set<string | number>
  }>({
    selectedPhotos: new Set<string | number>(),
    trainingPhotos: new Set<string | number>(),
  })

  // Référence pour éviter d'exécuter l'effet plusieurs fois
  const initializedRef = useRef(false)

  // Initialiser la sélection avec toutes les photos si defaultSelectAll est true
  useEffect(() => {
    if (defaultSelectAll && photos.length > 0 && !initializedRef.current) {
      initializedRef.current = true
      const allIds = new Set(photos.map((p) => p.id))
      setSelection({
        selectedPhotos: allIds,
        trainingPhotos: new Set<string | number>(),
      })
      parentGetSelection(allIds)
    }
  }, [defaultSelectAll, photos, parentGetSelection])

  const [viewMode, setViewMode] = useState<ViewMode>(
    userDeviceMobile ? 'column' : 'grid',
  )
  const [isFacesEmphasized, setIsFacesEmphasized] = useState(
    defaultIsFacesEmphasized,
  )
  const [selectionMode, setSelectionMode] = useState<SelectionMode>(
    noUi ? 'download' : 'none',
  )

  // Photos triées par confiance
  const sortedPhotos = useMemo(
    () => [...photos].sort((a, b) => a.confidence - b.confidence),
    [photos],
  )

  // Mode sélection : download
  const handleDownloadModeClick = () => {
    setSelectionMode((current) =>
      current === 'download' ? 'none' : 'download',
    )
  }

  // Mode sélection : training
  const handleTrainingModeClick = () => {
    // si on est en vue "Tout", on ne fait rien (bouton sera déjà disabled)
    if (showAlbumPhotos) return

    setSelectionMode((current) =>
      current === 'training' ? 'none' : 'training',
    )

    // 🔥 Chaque clic sur "Améliorer l'IA" toggle aussi le focus visage
    setIsFacesEmphasized((prev) => !prev)
  }

  const toggleDownloadSelection = (photoId: string | number) => {
    setSelection((prev) => {
      const selected = new Set(prev.selectedPhotos)
      if (selected.has(photoId)) {
        selected.delete(photoId)
      } else {
        selected.add(photoId)
      }
      parentGetSelection(selected)
      return {
        ...prev,
        selectedPhotos: selected,
      }
    })
  }

  const toggleTrainingSelection = (photoId: string | number) => {
    setSelection((prev) => {
      const selected = new Set(prev.selectedPhotos)
      const training = new Set(prev.trainingPhotos)

      if (training.has(photoId)) {
        training.delete(photoId)
        selected.delete(photoId)
      } else {
        training.add(photoId)
        selected.add(photoId)
      }

      parentGetSelection(selected)

      return {
        selectedPhotos: selected,
        trainingPhotos: training,
      }
    })
  }

  const handleCardSelect = (photoId: string | number) => {
    if (selectionMode === 'download') {
      toggleDownloadSelection(photoId)
    } else if (selectionMode === 'training') {
      toggleTrainingSelection(photoId)
    }
    // en mode "none" : clic ignoré
  }

  const handleDownload = () => {
    if (!onDownloadSelected) return
    const selectedIds = Array.from(selection.selectedPhotos)
    if (!selectedIds.length) return

    onDownloadSelected(selectedIds, Array.from(selection.trainingPhotos))
  }

  const handleValidateTraining = () => {
    const trainingIds = Array.from(selection.trainingPhotos)
    if (!trainingIds.length) return

    if (onValidateTrainingSelection) {
      onValidateTrainingSelection(trainingIds)
      return
    }

    // Fallback : on appelle onConfirmFace pour chaque photo
    trainingIds.forEach((id) => onConfirmFace(id, true))
  }

  return (
    <div className="flex min-h-dvh flex-col">
      {/* HEADER */}
      {!noUi && (
        <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur px-3 py-2 sm:px-4">
          <div className="flex items-center gap-3">
            <Link to="/dashboard">
              <Button
                size="icon"
                variant="outline"
                className="shrink-0 rounded-full"
              >
                <House className="h-5 w-5" />
              </Button>
            </Link>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Album
              </p>
              <h1 className="truncate text-base font-semibold sm:text-lg">
                {albumTitle ?? 'Inconnu'}
              </h1>
            </div>

            {/* Toggle Toutes / Mes photos - Tout violet, Moi jaune + loader */}
            <div className="shrink-0">
              <div className="inline-flex items-center gap-1 rounded-full border border-violet-300 bg-linear-to-r from-violet-50 via-violet-50 to-yellow-50 px-1.5 py-1 shadow-sm">
                {/* Bouton MOI (jaune + loader) */}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={cn(
                    'relative h-8 rounded-full px-4 text-xs sm:text-sm font-semibold transition-all',
                    !showAlbumPhotos
                      ? 'bg-yellow-400 text-black shadow-md ring-2 ring-yellow-300'
                      : 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200',
                  )}
                  onClick={() => {
                    if (showAlbumPhotos) handleToggleAlbumPhotos?.(false)
                  }}
                >
                  Moi
                </Button>
                {/* Bouton TOUT (violet) */}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={cn(
                    'h-8 rounded-full px-4 text-xs sm:text-sm font-medium transition-colors',
                    showAlbumPhotos
                      ? 'bg-violet-600 text-white shadow hover:bg-violet-700'
                      : 'text-violet-700 hover:bg-violet-100',
                  )}
                  onClick={() => {
                    if (!showAlbumPhotos) handleToggleAlbumPhotos?.(true)
                  }}
                >
                  {/* {isLoadingAlbumPhotos && (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  )} */}
                  Tout
                </Button>
              </div>
            </div>
          </div>

          {/* Ligne 2 : vue & modes */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {/* Vue + focus visage */}
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full bg-muted p-0.5">
                <Button
                  size="icon"
                  variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                  className="h-8 w-8 rounded-full"
                  onClick={() => setViewMode('grid')}
                >
                  <Grid className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant={viewMode === 'column' ? 'secondary' : 'ghost'}
                  className="h-8 w-8 rounded-full"
                  onClick={() => setViewMode('column')}
                >
                  <LayoutList className="h-4 w-4" />
                </Button>
              </div>

              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      size="icon"
                      variant={isFacesEmphasized ? 'secondary' : 'ghost'}
                      className="h-8 w-8 rounded-full"
                      onClick={() => setIsFacesEmphasized((prev) => !prev)}
                    >
                      {isFacesEmphasized ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Focus className="h-4 w-4" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isFacesEmphasized
                      ? 'Masquer le cadre sur le visage'
                      : 'Mettre en avant mon visage'}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            {/* Modes de sélection */}
            <div className="flex items-center gap-2">
              {/* Télécharger */}
              <Button
                size="sm"
                variant={selectionMode === 'download' ? 'default' : 'outline'}
                className="rounded-full px-3"
                onClick={handleDownloadModeClick}
              >
                <Download className="mr-1.5 h-4 w-4" />
                Télécharger
              </Button>

              {/* Améliorer l'IA */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span>
                      <Button
                        size="sm"
                        variant={
                          selectionMode === 'training' ? 'default' : 'outline'
                        }
                        className="rounded-full px-3"
                        onClick={handleTrainingModeClick}
                        disabled={showAlbumPhotos}
                      >
                        <UserCheck className="mr-1.5 h-4 w-4" />
                        Améliorer l&apos;IA
                      </Button>
                    </span>
                  </TooltipTrigger>
                  {showAlbumPhotos && (
                    <TooltipContent>
                      Passe en mode &quot;Moi&quot; pour entraîner l&apos;IA
                    </TooltipContent>
                  )}
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        </header>
      )}

      {/* Bandeau info IA */}
      {!noUi && (
        <div className="flex items-start gap-2 bg-blue-50 px-4 py-2 text-xs text-blue-800">
          <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Sélectionnez quelques photos nettes de votre visage pour aider
            l&apos;IA à mieux vous reconnaître.
          </p>
        </div>
      )}

      {/* Zone scrollable des photos */}
      <div className="grow overflow-auto p-2 sm:p-4">
        {emptyMessage && sortedPhotos.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-20 text-center">
            <p className="text-xl font-medium text-muted-foreground">
              {emptyMessage}
            </p>
            <p className="mt-2 text-sm text-muted-foreground/70">
              Passe en mode "Tout" pour voir toutes les photos de l'album
            </p>
          </div>
        ) : (
        <div
          className={cn(
            viewMode === 'grid'
              ? 'grid grid-cols-2 gap-1 sm:grid-cols-3 sm:gap-2'
              : 'flex flex-col space-y-2',
          )}
        >
          {sortedPhotos.map((photo, index) => {
            const PRIORITY_COUNT = 8

            const isPriority = showAlbumPhotos && index < PRIORITY_COUNT

            return (
              <PhotoCard
                key={photo.id}
                photo={photo}
                viewMode={viewMode}
                isSelected={selection.selectedPhotos.has(photo.id)}
                isForTraining={selection.trainingPhotos.has(photo.id)}
                isFacesEmphasized={isFacesEmphasized}
                selectionMode={selectionMode}
                onSelect={() => handleCardSelect(photo.id)}
                priority={isPriority} // 👈 ici
              />
            )
          })}
        </div>
        )}
      </div>

      {/* FOOTER */}
      {!noUi && (
        <footer className="sticky bottom-0 z-40 border-t bg-background/95 backdrop-blur px-4 py-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            {selectionMode === 'none' ? (
              <span>
                Choisissez un mode pour commencer à sélectionner des photos.
              </span>
            ) : (
              <>
                <span>
                  {selection.selectedPhotos.size} photo
                  {selection.selectedPhotos.size > 1 ? 's' : ''} sélectionnée
                  {selectionMode === 'download'
                    ? ' pour le téléchargement'
                    : ' pour l’IA'}
                </span>
                {selectionMode === 'training' && (
                  <span className="flex items-center gap-1">
                    <Badge variant="outline" className="text-[11px]">
                      {selection.trainingPhotos.size} pour l&apos;IA
                    </Badge>
                  </span>
                )}
              </>
            )}
          </div>

          {selectionMode !== 'none' && (
            <div className="mt-3">
              {selectionMode === 'download' && (
                <Button
                  onClick={handleDownload}
                  disabled={selection.selectedPhotos.size === 0}
                  className="w-full"
                  size="lg"
                >
                  <Download className="mr-2 h-5 w-5" />
                  Télécharger
                  {selection.selectedPhotos.size > 0 &&
                    ` (${selection.selectedPhotos.size})`}
                </Button>
              )}

              {selectionMode === 'training' && (
                <Button
                  onClick={handleValidateTraining}
                  disabled={selection.trainingPhotos.size === 0}
                  className="w-full"
                  size="lg"
                >
                  <UserCheck className="mr-2 h-5 w-5" />
                  Utiliser ces photos pour l&apos;IA
                </Button>
              )}
            </div>
          )}
        </footer>
      )}
    </div>
  )
}
