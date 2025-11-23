import { Check, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Photo, SelectionMode, ViewMode } from './photoGallery'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

interface PhotoCardProps {
  photo: Photo
  viewMode: ViewMode
  isSelected: boolean
  isForTraining: boolean
  isFacesEmphasized: boolean
  selectionMode: SelectionMode
  onSelect: () => void
  priority?: boolean
}

export const PhotoCard = ({
  photo,
  viewMode,
  isSelected,
  isForTraining,
  isFacesEmphasized,
  selectionMode,
  onSelect,
  priority = false,
}: PhotoCardProps) => {
  const [imgDimensions, setImgDimensions] = useState({
    naturalDims: {
      width: 0,
      height: 0,
    },
    clientDims: {
      width: 0,
      height: 0,
    },
  })

  const imgDimensionsRef = useRef<HTMLImageElement>(null)

  const updateImgDimensions = useCallback((node: HTMLImageElement | null) => {
    if (node !== null) {
      const newImgDimensions = {
        naturalDims: {
          width: node.naturalWidth,
          height: node.naturalHeight,
        },
        clientDims: {
          width: node.clientWidth,
          height: node.clientHeight,
        },
      }
      setImgDimensions(newImgDimensions)
    }
  }, [])

  useEffect(() => {
    const img = imgDimensionsRef.current
    if (!img) return

    if (img.complete) {
      updateImgDimensions(img)
    } else {
      const handler = () => updateImgDimensions(img)
      img.addEventListener('load', handler, { once: true })
      return () => img.removeEventListener('load', handler)
    }
  }, [updateImgDimensions])

  useEffect(() => {
    const img = imgDimensionsRef.current
    if (!img) return

    const ro = new ResizeObserver(() => updateImgDimensions(img))
    ro.observe(img)

    return () => {
      ro.disconnect()
    }
  }, [updateImgDimensions])

  const facialAreaClientStyle = useMemo(() => {
    const { naturalDims, clientDims } = imgDimensions

    const facialAreaClient = {
      x:
        naturalDims.width === 0
          ? 0
          : (clientDims.width / naturalDims.width) * photo.face_dimension.x,
      y:
        naturalDims.height === 0
          ? 0
          : (clientDims.height / naturalDims.height) * photo.face_dimension.y,
      width:
        naturalDims.width === 0
          ? 0
          : (clientDims.width / naturalDims.width) * photo.face_dimension.width,
      height:
        naturalDims.height === 0
          ? 0
          : (clientDims.height / naturalDims.height) *
            photo.face_dimension.height,
    }

    return {
      width: `${facialAreaClient.width}px`,
      height: `${facialAreaClient.height}px`,
      top: `${facialAreaClient.y}px`,
      left: `${facialAreaClient.x}px`,
    }
  }, [imgDimensions, photo.face_dimension])

  const confidenceDisplay =
    // eslint-disable-next-line
    photo.confidence !== undefined ? photo.confidence.toFixed(2) : ''

  const getConfidenceColor = () => {
    if (photo.confidence < 0.8)
      return 'bg-green-100 text-green-800 border-green-200'
    if (photo.confidence < 1)
      return 'bg-yellow-100 text-yellow-800 border-yellow-200'
    if (photo.confidence < 1.12)
      return 'bg-orange-100 text-orange-800 border-orange-200'
    if (photo.confidence < 1.3) return 'bg-black text-white border-white'
    return 'bg-red-100 text-red-800 border-red-200'
  }

  const showSelectionUI = selectionMode !== 'none'

  return (
    <div className="flex h-auto w-full items-center justify-center">
      <Card
        className={cn(
          'group overflow-hidden py-1 px-1 transition-all duration-200 hover:shadow-md',
          isSelected ? 'ring-1 ring-primary shadow-md sm:ring-2' : '',
          viewMode === 'column' ? 'mx-auto w-full max-w-2xl' : '',
        )}
      >
        <div className="relative">
          {/* Cadre visage */}
          <div
            className="pointer-events-none absolute z-10 border-[1px] border-yellow-500"
            style={{
              display: isFacesEmphasized ? 'block' : 'none',
              ...facialAreaClientStyle,
            }}
          />

          {/* Zone cliquable pour la sélection (uniquement en mode sélection) */}
          {showSelectionUI && (
            <button
              className="absolute inset-0 z-15 h-full w-full focus:outline-none"
              onClick={onSelect}
              aria-label={
                isSelected ? 'Désélectionner la photo' : 'Sélectionner la photo'
              }
              aria-pressed={isSelected}
            />
          )}

          {/* Image */}
          <div
            className={cn(
              'relative',
              viewMode === 'grid' ? 'h-auto w-full' : 'h-auto w-full',
            )}
          >
            <img
              src={photo.image_url}
              alt="Photo"
              className={cn(
                'rounded-lg',
                viewMode === 'grid'
                  ? 'h-auto w-full object-cover'
                  : 'h-auto w-full object-contain',
              )}
              ref={imgDimensionsRef}
              loading={'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
            />

            {/* Overlay de sélection */}
            {(isSelected || isForTraining) && (
              <div
                className={cn(
                  'pointer-events-none absolute inset-0 z-10 rounded-xl ring-2',
                  isForTraining
                    ? 'bg-blue-500/12 ring-blue-400'
                    : 'bg-primary/10 ring-primary/60',
                )}
              />
            )}

            {/* Bouton check / unselect */}
            {showSelectionUI && (
              <div
                className={cn(
                  'absolute right-2 top-2 z-20 transition-opacity',
                  isSelected
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100',
                )}
              >
                <Button
                  size="icon"
                  variant={isSelected ? 'destructive' : 'secondary'}
                  className={cn(
                    'rounded-full shadow-sm',
                    viewMode === 'column' ? 'h-9 w-9' : 'h-7 w-7',
                  )}
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelect()
                  }}
                >
                  {isSelected ? (
                    <X
                      className={viewMode === 'column' ? 'h-5 w-5' : 'h-4 w-4'}
                    />
                  ) : (
                    <Check
                      className={viewMode === 'column' ? 'h-5 w-5' : 'h-4 w-4'}
                    />
                  )}
                </Button>
              </div>
            )}
          </div>

          {/* Badge de confiance */}
          {/* eslint-disable-next-line */}
          {photo.confidence !== undefined && (
            <div
              className={cn(
                'z-10 rounded-lg',
                viewMode === 'grid'
                  ? 'absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 via-black/40 to-transparent p-2'
                  : 'mt-2 p-2',
              )}
            >
              <div className="flex items-center justify-start">
                <Badge
                  variant="outline"
                  className={cn(
                    'border font-medium',
                    getConfidenceColor(),
                    viewMode === 'column' ? 'text-sm' : 'text-xs',
                  )}
                  aria-label={photo.confidence.toFixed(5)}
                >
                  {confidenceDisplay}
                </Badge>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
