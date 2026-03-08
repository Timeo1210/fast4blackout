import { Download, X, CheckSquare, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useState } from 'react'
import { toast } from 'sonner'
import type { UserImageWithUrl } from '@/services/user-images.schema'
import { useUserDeviceMobile } from '@/hooks/useUserDeviceMobile'

interface SelectionFooterProps {
  selectedCount: number
  totalCount: number
  selectedPhotos: UserImageWithUrl[]
  onSelectAll: () => void
  onClearSelection: () => void
  onExitSelectionMode: () => void
}

export function SelectionFooter({
  selectedCount,
  totalCount,
  selectedPhotos,
  onSelectAll,
  onClearSelection,
  onExitSelectionMode,
}: SelectionFooterProps) {
  const [isDownloading, setIsDownloading] = useState(false)
  const userDeviceMobile = useUserDeviceMobile()

  const handleDownload = async () => {
    if (selectedPhotos.length === 0) {
      toast.error('Aucune photo selectionnee')
      return
    }

    setIsDownloading(true)
    const loadingToast = toast.loading('Preparation du telechargement...')

    try {
      const files = await Promise.all(
        selectedPhotos.map(async (photo) => {
          const imgRes = await fetch(photo.image_url)
          const imgArrayBuffer = await imgRes.arrayBuffer()
          return new File([imgArrayBuffer], `photo_${photo.image_id}.jpg`, {
            type:
              imgRes.headers.get('content-type') || 'application/octet-stream',
          })
        }),
      )

      toast.dismiss(loadingToast)

      // Mobile: utiliser Web Share API si disponible
      if (
        userDeviceMobile &&
        navigator.canShare &&
        navigator.canShare({ files })
      ) {
        try {
          await navigator.share({ files })
          toast.success('Photos partagees !')
          onClearSelection()
          onExitSelectionMode()
        } catch (error) {
          // L'utilisateur a annule le partage
          console.log('Share cancelled:', error)
        }
      } else {
        // Desktop: telecharger les fichiers sequentiellement
        const link = document.createElement('a')
        link.style.display = 'none'
        document.body.appendChild(link)

        for (const file of files) {
          const url = URL.createObjectURL(file)
          link.href = url
          link.download = file.name
          link.click()
          URL.revokeObjectURL(url)
        }

        document.body.removeChild(link)
        toast.success(`${selectedPhotos.length} photo(s) telechargee(s) !`)
        onClearSelection()
        onExitSelectionMode()
      }
    } catch (error) {
      console.error('Download error:', error)
      toast.dismiss(loadingToast)
      toast.error('Erreur lors du telechargement')
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur p-4 shadow-lg">
      <div className="container mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            variant="ghost"
            onClick={onExitSelectionMode}
            className="text-muted-foreground"
          >
            <X className="h-4 w-4 mr-1" />
            Annuler
          </Button>
          <span className="text-sm font-medium">
            {selectedCount} / {totalCount} photo
            {selectedCount > 1 ? 's' : ''} selectionnee
            {selectedCount > 1 ? 's' : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={selectedCount === totalCount ? onClearSelection : onSelectAll}
          >
            <CheckSquare className="h-4 w-4 mr-1" />
            {selectedCount === totalCount ? 'Deselectionner' : 'Tout'}
          </Button>

          <Button
            size="sm"
            onClick={handleDownload}
            disabled={selectedCount === 0 || isDownloading}
          >
            {isDownloading ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-1" />
            )}
            Telecharger
          </Button>
        </div>
      </div>
    </div>
  )
}
