import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import type { getUserFacesFromAllAlbumsSchema } from '@/services/dashboard.schema'
import { UploadFile } from '@/components/uploadFile'
import { beforeLoadAuth, updateUserOnboardingStatus } from '@/services/auth.api'
import { Button } from '@/components/ui/button'
import {
  getUserFacesFromAllAlbums,
  upsertUserFaceCentroidMulti,
} from '@/services/dashboard.api'
import { PhotoGallery } from '@/components/photoGallery'

export const Route = createFileRoute('/on-boarding')({
  component: OnBoardingComponent,
  beforeLoad: beforeLoadAuth('/on-boarding'),
})

function OnBoardingComponent() {
  const trackProgressIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const [step, setStep] = useState(1)
  const [elapsed, setElapsed] = useState(0)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const getUserFacesFromAllAlbumsMutation = useMutation({
    // TODO: explain this
    mutationFn: (data: getUserFacesFromAllAlbumsSchema) =>
      getUserFacesFromAllAlbums({ data }),
    onError: (error: any) => {
      toast.error(
        `Erreur lors de la récupération des visages : ${error.message}`,
      )
    },
    onSuccess: (response) => {
      if (response.length === 0) {
        toast.error('No faces found in the uploaded photo.')
        return
      }
      if (trackProgressIntervalRef.current) {
        clearInterval(trackProgressIntervalRef.current)
      }
      setElapsed(0)
      trackProgressIntervalRef.current = null

      queryClient.resetQueries()
    },
    onMutate: () => {
      const start = Date.now()

      trackProgressIntervalRef.current = setInterval(() => {
        const diff = Date.now() - start
        const seconds = Math.min(diff / 1000, 35) // clamp à 35s

        setElapsed(seconds)
      }, 1000)
    },
  })
  const selectedFacesIdsRef = useRef<Set<string | number>>(new Set())
  const [selectedCount, setSelectedCount] = useState(0)
  const handleUploadSuccess = () => {
    if (step === 2) {
      getUserFacesFromAllAlbumsMutation.mutate({ limit: 50, threshold: 1.13 })
    }
    if (step === 3) {
      const selectedFacesIds = Array.from(selectedFacesIdsRef.current)
      ;(async () => {
        if (selectedFacesIds.length > 0) {
          // Do something with the selected photo IDs
          await upsertUserFaceCentroidMulti({
            data: {
              face_ids: selectedFacesIds as Array<number>,
            },
          })
        }
        await updateUserOnboardingStatus({ data: { isOnboarded: true } })
      })()
        .then(() => {
          navigate({ to: '/dashboard' })
        })
        .catch((error) => {
          toast.error(
            `Erreur lors de la mise à jour du statut : ${error.message}`,
          )
        })
    }
    setStep((prev) => prev + 1)
  }

  const getLoadingMessage = () => {
    if (elapsed >= 35) {
      return "Encore un peu de patience… On termine d'analyser ta photo."
    }

    if (elapsed < 10) {
      return 'Analyse de ton visage dans toutes les photos de Blackout…'
    }

    if (elapsed < 20) {
      return 'On scanne les albums pour repérer où tu apparais…'
    }

    return 'On affine les résultats pour mieux te reconnaître…'
  }

  const renderStep = (step: number) => {
    switch (step) {
      case 1:
        return (
          <>
            <p className="text-lg text-center">
              Pour utiliser Fast4Blackout, nous avons besoin de d'une photos de
              toi maintenant pour te trouver dans les albums Blackout !
            </p>
            <p className="text-lg text-center mt-4">
              N'hésite pas à utiliser la caméra de ton téléphone&nbsp;!
              <br />
              Prends-toi de face avec une bonne luminosité.
            </p>

            <Button
              variant="default"
              className="mt-4"
              onClick={() => handleUploadSuccess()}
            >
              Commencer
            </Button>
          </>
        )
      case 2:
        return (
          <>
            <p className="text-lg">
              Upload une photo de ton visage avec une bonne luminosité.
            </p>
            <p className="text-lg text-center mt-4">
              N'hésite pas à utiliser la caméra de ton téléphone&nbsp;!
            </p>

            <UploadFile key="step-1" onUploadSuccess={handleUploadSuccess} />
            <p className="text-sm text-gray-500">
              Le traitement de la photo peut prendre entre 5 et 10 secondes.
            </p>
            <p className="text-sm text-gray-500">
              La photo ne sera pas conservée.
            </p>
          </>
        )
      case 3:
      case 4:
        return (
          <>
            {/* Loading state */}
            {getUserFacesFromAllAlbumsMutation.isPending && (
              <div className="flex flex-col items-center justify-center gap-4 py-16">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />

                <div className="w-full max-w-md space-y-2">
                  {/* Barre de progression */}
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-200"
                      style={{ width: `${(elapsed / 35) * 100}%` }}
                    />
                  </div>

                  {/* Texte principal */}
                  <p className="text-sm text-muted-foreground text-center">
                    {getLoadingMessage()}
                  </p>

                  {/* Petit sous-texte d'explication */}
                  {elapsed < 35 ? (
                    <p className="text-xs text-muted-foreground/80 text-center">
                      Cette étape peut prendre jusqu'à 35 secondes.
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground/80 text-center">
                      Si c'est un peu long, c'est normal : on compare ton visage
                      à toutes les photos Blackout pour ne rien rater.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Content */}
            {getUserFacesFromAllAlbumsMutation.isSuccess && (
              <>
                {/* Header explicatif */}
                <div className="text-center space-y-3 mb-6">
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-100 text-amber-800 text-sm font-medium">
                    <span>👆</span>
                    <span>Désélectionne les photos où ce n'est pas toi</span>
                  </div>
                  <p className="text-muted-foreground">
                    Toutes les photos sont sélectionnées par défaut.
                    <br />
                    <strong>Clique sur celles où tu n'apparais pas</strong> pour
                    les retirer.
                  </p>
                  <p className="text-xs text-muted-foreground/70">
                    Tu auras ensuite accès à tous les albums Blackout.
                  </p>
                </div>

                {/* Sticky top action bar */}
                <div className="sticky top-3 z-30 mb-4">
                  <div className="mx-auto max-w-6xl rounded-2xl border bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60 shadow-sm">
                    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2 p-2">
                      <div className="px-2 py-1 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {selectedCount}
                        </span>{' '}
                        photo{selectedCount > 1 ? 's' : ''} sélectionnée
                        {selectedCount > 1 ? 's' : ''}
                      </div>

                      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                        <Button
                          className="w-full sm:w-auto"
                          onClick={() => handleUploadSuccess()}
                        >
                          C'est bon, valider
                          {step === 4 && (
                            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                          )}
                        </Button>

                        <Button
                          variant="outline"
                          className="w-full sm:w-auto"
                          onClick={() => handleUploadSuccess()}
                        >
                          Je ne suis sur aucune photo
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Gallery */}
                <div className="mx-auto max-w-6xl">
                  <PhotoGallery
                    photos={getUserFacesFromAllAlbumsMutation.data}
                    onConfirmFace={(_, __) => {}}
                    onDownloadSelected={(_, __) => {}}
                    noUi={true}
                    defaultIsFacesEmphasized={true}
                    defaultSelectAll={true}
                    parentGetSelection={(selectedPhotoIds) => {
                      selectedFacesIdsRef.current = selectedPhotoIds
                      setSelectedCount(selectedPhotoIds.size)
                    }}
                  />
                </div>
              </>
            )}
          </>
        )
    }
  }

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8 max-w-5xl">
      <div className="flex flex-col items-center gap-6">
        <h1 className="text-3xl font-bold tracking-tight">On&nbsp;Boarding</h1>
        <div className="w-full text-center">{renderStep(step)}</div>
      </div>
    </div>
  )
}
