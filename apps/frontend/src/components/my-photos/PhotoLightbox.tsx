import {
  useEffect,
  useCallback,
  useState,
  useRef,
  useMemo,
} from 'react'
import {
  X,
  Download,
  UserX,
  Loader2,
  ScanFace,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { UserImageWithUrl } from '@/services/user-images.schema'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface PhotoLightboxProps {
  photo: UserImageWithUrl
  onClose: () => void
  onReject?: () => void
  isRejecting?: boolean
  /** Pour les photos possibles : confirmer */
  onConfirm?: () => void
  isConfirming?: boolean
  /** Afficher le cadre facial par défaut (pour les photos possibles) */
  showFaceBoxByDefault?: boolean
  /** Navigation */
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
}

export function PhotoLightbox({
  photo,
  onClose,
  onReject,
  isRejecting,
  onConfirm,
  isConfirming,
  showFaceBoxByDefault = false,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
}: PhotoLightboxProps) {
  const [showRejectConfirm, setShowRejectConfirm] = useState(false)
  const [showFaceBox, setShowFaceBox] = useState(showFaceBoxByDefault)
  const [imgDimensions, setImgDimensions] = useState({
    naturalWidth: 0,
    naturalHeight: 0,
    clientWidth: 0,
    clientHeight: 0,
  })
  const imgRef = useRef<HTMLImageElement>(null)

  // Réinitialiser showFaceBox quand on change de photo
  useEffect(() => {
    setShowFaceBox(showFaceBoxByDefault)
  }, [photo.face_id, showFaceBoxByDefault])

  // Mettre à jour les dimensions de l'image
  const updateImgDimensions = useCallback(() => {
    const img = imgRef.current
    if (img) {
      setImgDimensions({
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        clientWidth: img.clientWidth,
        clientHeight: img.clientHeight,
      })
    }
  }, [])

  // Observer les changements de taille de l'image
  useEffect(() => {
    const img = imgRef.current
    if (!img) return

    if (img.complete) {
      updateImgDimensions()
    } else {
      img.addEventListener('load', updateImgDimensions, { once: true })
    }

    const ro = new ResizeObserver(updateImgDimensions)
    ro.observe(img)

    return () => {
      img.removeEventListener('load', updateImgDimensions)
      ro.disconnect()
    }
  }, [updateImgDimensions, photo.image_url])

  // Calculer le style du cadre facial
  const faceBoxStyle = useMemo(() => {
    const { naturalWidth, naturalHeight, clientWidth, clientHeight } =
      imgDimensions
    const { facial_area } = photo

    if (naturalWidth === 0 || naturalHeight === 0) {
      return { display: 'none' as const }
    }

    const scaleX = clientWidth / naturalWidth
    const scaleY = clientHeight / naturalHeight

    return {
      width: `${facial_area.w * scaleX}px`,
      height: `${facial_area.h * scaleY}px`,
      top: `${facial_area.y * scaleY}px`,
      left: `${facial_area.x * scaleX}px`,
    }
  }, [imgDimensions, photo.facial_area])

  // Gestion des touches clavier
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (showRejectConfirm) {
        if (e.key === 'Escape') {
          setShowRejectConfirm(false)
        }
        return
      }

      switch (e.key) {
        case 'Escape':
          onClose()
          break
        case 'ArrowLeft':
          if (hasPrevious && onPrevious) {
            onPrevious()
          }
          break
        case 'ArrowRight':
          if (hasNext && onNext) {
            onNext()
          }
          break
      }
    },
    [onClose, showRejectConfirm, hasPrevious, hasNext, onPrevious, onNext],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [handleKeyDown])

  const handleDownload = async () => {
    try {
      const response = await fetch(photo.image_url)
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = url
      link.download = `photo_${photo.image_id}.jpg`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast.success('Photo telechargee !')
    } catch (error) {
      console.error('Download error:', error)
      toast.error('Erreur lors du telechargement')
    }
  }

  const handleRejectClick = () => {
    setShowRejectConfirm(true)
  }

  const handleConfirmReject = () => {
    onReject?.()
    setShowRejectConfirm(false)
  }

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/90"
      onClick={onClose}
    >
      {/* Actions */}
      <div className="absolute top-4 right-4 flex gap-2 z-10">
        {/* Bouton toggle cadre facial */}
        {showFaceBoxByDefault && (
          <Button
            size="icon"
            variant="secondary"
            className={cn(
              'rounded-full transition-colors',
              showFaceBox
                ? 'bg-yellow-500 hover:bg-yellow-600 text-white'
                : 'bg-white/80 hover:bg-white',
            )}
            onClick={(e) => {
              e.stopPropagation()
              setShowFaceBox(!showFaceBox)
            }}
            title={showFaceBox ? 'Masquer le cadre' : 'Afficher le cadre'}
          >
            <ScanFace className="h-5 w-5" />
          </Button>
        )}
        {onReject && (
          <Button
            size="icon"
            variant="secondary"
            className="rounded-full bg-red-500/80 hover:bg-red-600 text-white"
            onClick={(e) => {
              e.stopPropagation()
              handleRejectClick()
            }}
            disabled={isRejecting}
            title="Ce n'est pas moi"
          >
            {isRejecting ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <UserX className="h-5 w-5" />
            )}
          </Button>
        )}
        <Button
          size="icon"
          variant="secondary"
          className="rounded-full"
          onClick={(e) => {
            e.stopPropagation()
            handleDownload()
          }}
        >
          <Download className="h-5 w-5" />
        </Button>
        <Button
          size="icon"
          variant="secondary"
          className="rounded-full"
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      {/* Bouton précédent */}
      {hasPrevious && onPrevious && (
        <Button
          size="icon"
          variant="secondary"
          className="absolute left-4 top-1/2 -translate-y-1/2 z-10 rounded-full h-12 w-12 bg-black/50 hover:bg-black/70 text-white"
          onClick={(e) => {
            e.stopPropagation()
            onPrevious()
          }}
        >
          <ChevronLeft className="h-8 w-8" />
        </Button>
      )}

      {/* Bouton suivant */}
      {hasNext && onNext && (
        <Button
          size="icon"
          variant="secondary"
          className="absolute right-4 top-1/2 -translate-y-1/2 z-10 rounded-full h-12 w-12 bg-black/50 hover:bg-black/70 text-white"
          onClick={(e) => {
            e.stopPropagation()
            onNext()
          }}
        >
          <ChevronRight className="h-8 w-8" />
        </Button>
      )}

      {/* Image avec cadre facial */}
      <div className="relative" onClick={(e) => e.stopPropagation()}>
        <img
          ref={imgRef}
          src={photo.image_url}
          alt="Photo agrandie"
          className="max-h-[90vh] max-w-[90vw] object-contain"
        />

        {/* Cadre facial */}
        {showFaceBox && (
          <div
            className="pointer-events-none absolute border-2 border-yellow-400 rounded-sm shadow-lg"
            style={faceBoxStyle}
          />
        )}
      </div>

      {/* Zone inférieure : album + boutons feedback (pour photos possibles) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3">
        {/* Boutons de feedback pour photos possibles */}
        {onConfirm && (
          <div
            className="flex gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              size="lg"
              className="rounded-full bg-green-500 hover:bg-green-600 text-white shadow-lg"
              onClick={onConfirm}
              disabled={isConfirming || isRejecting}
            >
              {isConfirming ? (
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
              ) : (
                <CheckCircle2 className="h-5 w-5 mr-2" />
              )}
              C'est moi
            </Button>
            <Button
              size="lg"
              className="rounded-full bg-red-500 hover:bg-red-600 text-white shadow-lg"
              onClick={onReject}
              disabled={isConfirming || isRejecting}
            >
              {isRejecting ? (
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
              ) : (
                <UserX className="h-5 w-5 mr-2" />
              )}
              Pas moi
            </Button>
          </div>
        )}

        {/* Info album */}
        <div className="bg-black/60 text-white px-4 py-2 rounded-full text-sm">
          {photo.album_name}
        </div>
      </div>

      {/* Popup de confirmation de rejet */}
      {showRejectConfirm && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-black/70"
          onClick={(e) => {
            e.stopPropagation()
            setShowRejectConfirm(false)
          }}
        >
          <div
            className="bg-white rounded-xl p-6 max-w-sm mx-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Retirer cette photo ?
            </h3>
            <p className="text-gray-600 text-sm mb-4">
              Cette photo ne sera plus affichée dans "Mes Photos". Cette action
              est irréversible.
            </p>
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                onClick={() => setShowRejectConfirm(false)}
                disabled={isRejecting}
              >
                Annuler
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirmReject}
                disabled={isRejecting}
              >
                {isRejecting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Retrait...
                  </>
                ) : (
                  'Retirer'
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
