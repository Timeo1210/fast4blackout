import { useState, useMemo, useEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  ChevronDown,
  ChevronRight,
  Camera,
  House,
  CheckSquare,
  ImageOff,
  X,
  Loader2,
} from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  useUserImages,
  useConfirmFace,
  useRejectFace,
} from '@/services/user-images.queries'
import type {
  PeriodFilter,
  UserImageWithUrl,
} from '@/services/user-images.schema'
import { MyPhotoCard } from './MyPhotoCard'
import { PeriodDropdown } from './PeriodDropdown'
import { PhotoLightbox } from './PhotoLightbox'
import { SelectionFooter } from './SelectionFooter'

interface MyPhotosPageProps {
  initialPeriod: PeriodFilter
}

export function MyPhotosPage({ initialPeriod }: MyPhotosPageProps) {
  const navigate = useNavigate()
  const [period, setPeriod] = useState<PeriodFilter>(initialPeriod)
  const [isPossibleExpanded, setIsPossibleExpanded] = useState(false)
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    photo: UserImageWithUrl
    isConfirmed: boolean
    index: number
  } | null>(null)
  const [isSelectionMode, setIsSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useUserImages(period)
  const confirmMutation = useConfirmFace()
  const rejectMutation = useRejectFace()

  // Ref pour l'élément sentinelle (infinite scroll)
  const loadMoreRef = useRef<HTMLDivElement>(null)

  // Infinite scroll avec IntersectionObserver
  useEffect(() => {
    const sentinel = loadMoreRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage()
        }
      },
      {
        root: null,
        rootMargin: '200px', // Déclencher 200px avant d'atteindre le bas
        threshold: 0,
      },
    )

    observer.observe(sentinel)

    return () => {
      observer.disconnect()
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  // Auto-expand possible section if no confirmed photos
  const shouldAutoExpandPossible = useMemo(() => {
    return data.confirmed.length === 0 && data.possible.length > 0
  }, [data.confirmed.length, data.possible.length])

  const handlePeriodChange = (newPeriod: PeriodFilter) => {
    setPeriod(newPeriod)
    navigate({
      to: '/my-photos',
      search: { period: newPeriod },
      replace: true,
    })
  }

  const handleConfirm = (faceId: number) => {
    confirmMutation.mutate(faceId, {
      onSuccess: () => {
        toast.success('Photo confirmee !')
      },
      onError: () => {
        toast.error('Erreur lors de la confirmation')
      },
    })
  }

  const handleReject = (faceId: number) => {
    rejectMutation.mutate(faceId, {
      onSuccess: () => {
        toast.success('Photo retiree')
      },
      onError: () => {
        toast.error('Erreur lors du retrait')
      },
    })
  }

  const handlePhotoClick = (
    photo: UserImageWithUrl,
    isConfirmed: boolean,
    index: number,
  ) => {
    if (isSelectionMode) {
      toggleSelection(photo.face_id)
    } else {
      setLightboxPhoto({ photo, isConfirmed, index })
    }
  }

  // Navigation dans le lightbox
  const currentList = lightboxPhoto?.isConfirmed
    ? data.confirmed
    : data.possible
  const hasPrevious = lightboxPhoto ? lightboxPhoto.index > 0 : false
  const hasNext = lightboxPhoto
    ? lightboxPhoto.index < currentList.length - 1
    : false

  const handleLightboxPrevious = () => {
    if (!lightboxPhoto || !hasPrevious) return
    const newIndex = lightboxPhoto.index - 1
    const newPhoto = currentList[newIndex]
    setLightboxPhoto({
      photo: newPhoto,
      isConfirmed: lightboxPhoto.isConfirmed,
      index: newIndex,
    })
  }

  const handleLightboxNext = () => {
    if (!lightboxPhoto || !hasNext) return
    const newIndex = lightboxPhoto.index + 1
    const newPhoto = currentList[newIndex]
    setLightboxPhoto({
      photo: newPhoto,
      isConfirmed: lightboxPhoto.isConfirmed,
      index: newIndex,
    })
  }

  const handleAlbumClick = (albumId: number, albumName: string) => {
    navigate({
      to: '/albums/$albumId',
      params: { albumId: String(albumId) },
      search: { albumTitle: albumName },
    })
  }

  const toggleSelection = (faceId: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(faceId)) {
        next.delete(faceId)
      } else {
        next.add(faceId)
      }
      return next
    })
  }

  const handleSelectAll = () => {
    const allIds = new Set(data.confirmed.map((p) => p.face_id))
    setSelectedIds(allIds)
  }

  const handleClearSelection = () => {
    setSelectedIds(new Set())
  }

  const handleExitSelectionMode = () => {
    setIsSelectionMode(false)
    setSelectedIds(new Set())
  }

  const selectedPhotos = useMemo(() => {
    return data.confirmed.filter((p) => selectedIds.has(p.face_id))
  }, [data.confirmed, selectedIds])

  const totalPhotos = data.totalConfirmed + data.totalPossible
  const hasNoPhotos = totalPhotos === 0

  return (
    <div className="min-h-dvh bg-background pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link to="/dashboard">
              <Button size="icon" variant="outline" className="rounded-full">
                <House className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-lg font-semibold sm:text-xl">Mes Photos</h1>
              <p className="text-xs text-muted-foreground">
                {totalPhotos} photo{totalPhotos > 1 ? 's' : ''} trouvée
                {totalPhotos > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {data.confirmed.length > 0 && (
              <Button
                size="sm"
                variant={isSelectionMode ? 'destructive' : 'outline'}
                onClick={() =>
                  isSelectionMode
                    ? handleExitSelectionMode()
                    : setIsSelectionMode(true)
                }
                className="hidden sm:flex"
              >
                {isSelectionMode ? (
                  <>
                    <X className="h-4 w-4 mr-1" />
                    Annuler
                  </>
                ) : (
                  <>
                    <CheckSquare className="h-4 w-4 mr-1" />
                    Selectionner
                  </>
                )}
              </Button>
            )}
            {/* <PeriodDropdown value={period} onChange={handlePeriodChange} /> */}
          </div>
        </div>

        {/* Mobile selection button */}
        {data.confirmed.length > 0 && (
          <Button
            size="sm"
            variant={isSelectionMode ? 'destructive' : 'outline'}
            onClick={() =>
              isSelectionMode
                ? handleExitSelectionMode()
                : setIsSelectionMode(true)
            }
            className="mt-2 sm:hidden w-full"
          >
            {isSelectionMode ? (
              <>
                <X className="h-4 w-4 mr-1" />
                Annuler la selection
              </>
            ) : (
              <>
                <CheckSquare className="h-4 w-4 mr-1" />
                Selectionner des photos
              </>
            )}
          </Button>
        )}
      </header>

      {/* Contenu */}
      <main className="p-4">
        {/* Etat vide global */}
        {hasNoPhotos && (
          <EmptyState
            title="Aucune photo trouvee"
            message="Explore les albums pour decouvrir les evenements !"
            showDashboardLink
          />
        )}

        {/* Photos confirmees */}
        {data.confirmed.length > 0 && (
          <section className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <Camera className="h-5 w-5 text-green-600" />
              <h2 className="text-base font-medium">Mes photos</h2>
              <Badge variant="secondary" className="ml-2">
                {data.totalConfirmed}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 items-start">
              {data.confirmed.map((photo, index) => (
                <MyPhotoCard
                  key={photo.face_id}
                  photo={photo}
                  isSelectionMode={isSelectionMode}
                  isSelected={selectedIds.has(photo.face_id)}
                  onClick={() => handlePhotoClick(photo, true, index)}
                  onAlbumClick={() =>
                    handleAlbumClick(photo.album_id, photo.album_name)
                  }
                />
              ))}
            </div>
          </section>
        )}

        {/* Section etat vide pour confirmed mais avec possible */}
        {data.confirmed.length === 0 && data.possible.length > 0 && (
          <div className="mb-6 p-4 bg-muted/50 rounded-lg text-center">
            <p className="text-sm text-muted-foreground">
              Aucune photo confirmee. Verifiez les photos possibles ci-dessous.
            </p>
          </div>
        )}

        {/* Photos possibles (section collapsible) */}
        {data.possible.length > 0 && (
          <section>
            <button
              onClick={() => setIsPossibleExpanded(!isPossibleExpanded)}
              className="flex items-center gap-2 w-full text-left mb-4 hover:bg-muted/50 p-2 rounded-lg transition-colors"
            >
              {isPossibleExpanded || shouldAutoExpandPossible ? (
                <ChevronDown className="h-5 w-5 text-yellow-600" />
              ) : (
                <ChevronRight className="h-5 w-5 text-yellow-600" />
              )}
              <h2 className="text-base font-medium">Photos possibles</h2>
              <Badge
                variant="outline"
                className="ml-2 bg-yellow-50 text-yellow-700 border-yellow-200"
              >
                {data.totalPossible}
              </Badge>
              <span className="text-xs text-muted-foreground ml-auto">
                Verifiez si c'est bien vous
              </span>
            </button>

            {(isPossibleExpanded || shouldAutoExpandPossible) && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 items-start">
                {data.possible.map((photo, index) => (
                  <MyPhotoCard
                    key={photo.face_id}
                    photo={photo}
                    showFeedback
                    showSimilarity
                    onClick={() =>
                      setLightboxPhoto({ photo, isConfirmed: false, index })
                    }
                    onAlbumClick={() =>
                      handleAlbumClick(photo.album_id, photo.album_name)
                    }
                    onConfirm={() => handleConfirm(photo.face_id)}
                    onReject={() => handleReject(photo.face_id)}
                    isConfirming={
                      confirmMutation.isPending &&
                      confirmMutation.variables === photo.face_id
                    }
                    isRejecting={
                      rejectMutation.isPending &&
                      rejectMutation.variables === photo.face_id
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Sentinelle pour infinite scroll */}
        <div ref={loadMoreRef} className="h-1" />

        {/* Indicateur de chargement */}
        {isFetchingNextPage && (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
      </main>

      {/* Lightbox */}
      {lightboxPhoto && (
        <PhotoLightbox
          photo={lightboxPhoto.photo}
          onClose={() => setLightboxPhoto(null)}
          onReject={
            lightboxPhoto.isConfirmed
              ? () => {
                  handleReject(lightboxPhoto.photo.face_id)
                  setLightboxPhoto(null)
                }
              : () => {
                  handleReject(lightboxPhoto.photo.face_id)
                  // Passer à la photo suivante ou fermer si c'est la dernière
                  if (hasNext) {
                    handleLightboxNext()
                  } else if (hasPrevious) {
                    handleLightboxPrevious()
                  } else {
                    setLightboxPhoto(null)
                  }
                }
          }
          isRejecting={
            rejectMutation.isPending &&
            rejectMutation.variables === lightboxPhoto.photo.face_id
          }
          onConfirm={
            !lightboxPhoto.isConfirmed
              ? () => {
                  handleConfirm(lightboxPhoto.photo.face_id)
                  // Passer à la photo suivante ou fermer si c'est la dernière
                  if (hasNext) {
                    handleLightboxNext()
                  } else if (hasPrevious) {
                    handleLightboxPrevious()
                  } else {
                    setLightboxPhoto(null)
                  }
                }
              : undefined
          }
          isConfirming={
            confirmMutation.isPending &&
            confirmMutation.variables === lightboxPhoto.photo.face_id
          }
          showFaceBoxByDefault={!lightboxPhoto.isConfirmed}
          onPrevious={handleLightboxPrevious}
          onNext={handleLightboxNext}
          hasPrevious={hasPrevious}
          hasNext={hasNext}
        />
      )}

      {/* Footer de selection */}
      {isSelectionMode && (
        <SelectionFooter
          selectedCount={selectedIds.size}
          totalCount={data.confirmed.length}
          selectedPhotos={selectedPhotos}
          onSelectAll={handleSelectAll}
          onClearSelection={handleClearSelection}
          onExitSelectionMode={handleExitSelectionMode}
        />
      )}
    </div>
  )
}

interface EmptyStateProps {
  title: string
  message: string
  showDashboardLink?: boolean
}

function EmptyState({ title, message, showDashboardLink }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <ImageOff className="h-16 w-16 text-muted-foreground/50 mb-4" />
      <h3 className="text-lg font-medium mb-2">{title}</h3>
      <p className="text-muted-foreground mb-6">{message}</p>
      {showDashboardLink && (
        <Link to="/dashboard">
          <Button>Voir les albums</Button>
        </Link>
      )}
    </div>
  )
}
