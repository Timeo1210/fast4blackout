import { Check, X, Loader2, CheckCircle2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { UserImageWithUrl } from '@/services/user-images.schema'
import { cn } from '@/lib/utils'

/**
 * Retourne la couleur du badge de similarité basée sur le score
 * Gradient: noir (0.45, bas) → rouge → orange → jaune (0.50, haut)
 */
function getSimilarityColor(similarity: number): {
  bg: string
  text: string
} {
  // Normaliser entre 0 et 1 (0.45 = 0, 0.50 = 1)
  const normalized = Math.max(0, Math.min(1, (similarity - 0.45) / 0.05))

  if (normalized < 0.25) {
    // Noir - score très bas
    return {
      bg: 'bg-zinc-800',
      text: 'text-zinc-100',
    }
  } else if (normalized < 0.5) {
    // Rouge - score bas
    return {
      bg: 'bg-red-100',
      text: 'text-red-800',
    }
  } else if (normalized < 0.75) {
    // Orange - score moyen
    return {
      bg: 'bg-orange-100',
      text: 'text-orange-800',
    }
  } else {
    // Jaune - score élevé (proche du seuil confirmé)
    return {
      bg: 'bg-yellow-100',
      text: 'text-yellow-800',
    }
  }
}

interface MyPhotoCardProps {
  photo: UserImageWithUrl
  showFeedback?: boolean
  showSimilarity?: boolean
  isSelectionMode?: boolean
  isSelected?: boolean
  selectionColor?: string
  onClick: () => void
  onAlbumClick: () => void
  onConfirm?: () => void
  onReject?: () => void
  isConfirming?: boolean
  isRejecting?: boolean
}

export function MyPhotoCard({
  photo,
  showFeedback = false,
  showSimilarity = false,
  isSelectionMode = false,
  isSelected = false,
  selectionColor = '#0ea5e9', // sky-500
  onClick,
  onAlbumClick,
  onConfirm,
  onReject,
  isConfirming,
  isRejecting,
}: MyPhotoCardProps) {
  const similarityColor = showSimilarity
    ? getSimilarityColor(photo.similarity)
    : null

  return (
    <Card
      className={cn(
        'group overflow-hidden p-1 transition-all shadow-sm hover:shadow-md self-start relative',
      )}
      style={
        isSelected
          ? {
              backgroundColor: selectionColor,
            }
          : undefined
      }
    >
      <div className="relative flex bg-card rounded-lg overflow-hidden">
        {/* Checkbox en mode selection */}
        {isSelectionMode && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onClick()
            }}
            className={cn(
              'absolute top-2 left-2 z-10 h-6 w-6 rounded-full border-2 flex items-center justify-center transition-colors',
            )}
            style={
              isSelected
                ? {
                    backgroundColor: selectionColor,
                    borderColor: selectionColor,
                    color: 'var(--primary-foreground)',
                  }
                : {
                    backgroundColor: 'rgba(255, 255, 255, 0.8)',
                    borderColor: 'rgba(209, 213, 219, 1)', // gray-300
                  }
            }
          >
            {isSelected && <Check className="h-4 w-4" />}
          </button>
        )}

        {/* Badge de similarité (pour photos possibles) */}
        {showSimilarity && similarityColor && (
          <div className="absolute top-2 left-2 z-10">
            <Badge
              className={cn(
                'text-xs font-medium shadow-md',
                similarityColor.bg,
                similarityColor.text,
              )}
            >
              {(photo.similarity * 100).toFixed(0)}%
            </Badge>
          </div>
        )}

        {/* Image cliquable - aspect-auto pour s'adapter à l'image */}
        <button
          onClick={onClick}
          className="w-full overflow-hidden rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <img
            src={photo.image_url}
            alt="Ma photo"
            className="w-full h-auto min-h-32 max-h-80 object-cover transition-transform group-hover:scale-105"
            loading="lazy"
          />
        </button>

        {/* Badge album (cliquable) */}
        <button
          onClick={(e) => {
            e.stopPropagation()
            onAlbumClick()
          }}
          className="absolute bottom-2 left-2"
        >
          <Badge
            variant="secondary"
            className="backdrop-blur-md bg-white/90 dark:bg-black/90 text-foreground border border-border/50 shadow-lg hover:bg-white dark:hover:bg-black transition-all text-xs font-medium"
          >
            {photo.album_name}
          </Badge>
        </button>

        {/* Boutons de feedback (pour photos possibles) */}
        {showFeedback && (
          <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              size="icon"
              variant="secondary"
              className="h-8 w-8 rounded-full bg-green-500 hover:bg-green-600 text-white shadow-lg"
              onClick={(e) => {
                e.stopPropagation()
                onConfirm?.()
              }}
              disabled={isConfirming || isRejecting}
              title="C'est moi"
            >
              {isConfirming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
            </Button>
            <Button
              size="icon"
              variant="secondary"
              className="h-8 w-8 rounded-full bg-red-500 hover:bg-red-600 text-white shadow-lg"
              onClick={(e) => {
                e.stopPropagation()
                onReject?.()
              }}
              disabled={isConfirming || isRejecting}
              title="Pas moi"
            >
              {isRejecting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <X className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}

        {/* Indicateur de selection visible sur mobile */}
        {isSelected && !isSelectionMode && (
          <div className="absolute top-2 right-2">
            <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
              <Check className="h-4 w-4 text-primary-foreground" />
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
