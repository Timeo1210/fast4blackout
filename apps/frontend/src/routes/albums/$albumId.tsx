import { useEffect, useMemo, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { toast } from 'sonner'

import { useMutation } from '@tanstack/react-query'
import type { Photo } from '@/components/photoGallery'
import { beforeLoadAuth } from '@/services/auth.api'
import {
  getImagesFromAlbum,
  getUserFacesFromAlbum,
  upsertUserFaceCentroidMulti,
} from '@/services/dashboard.api'

import { useUserDeviceMobile } from '@/hooks/useUserDeviceMobile'
import { PhotoGallery } from '@/components/photoGallery'

// ----------------- ROUTE -----------------

export const Route = createFileRoute('/albums/$albumId')({
  component: RouteComponent,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      albumTitle:
        typeof search.albumTitle === 'string' && search.albumTitle.trim().length
          ? search.albumTitle
          : undefined,
    }
  },
  loader: async ({ params, context, location }) => {
    const { albumId } = params
    await beforeLoadAuth(location.href)

    // return getImagesFromAlbum({
    //   data: { albumId: Number(albumId) },
    // });
    return getUserFacesFromAlbum({
      data: {
        albumId: Number(albumId),
        userId: context.authState.isAuthenticated
          ? context.authState.user.id
          : '',
        threshold: parseFloat(import.meta.env.VITE_DEEPFACE_TRESHOLD) || 1.0,
      },
    })
  },
})

// ----------------- HELPERS -----------------

// Mapping commun pour transformer la réponse API en Photo pour la galerie.
const mapItemToPhoto = (item: any): Photo => {
  return {
    id: item.face_id || item.id,
    image_url: item.image_url,
    confidence: item.distance,
    face_dimension: {
      height: parseInt(item.face_height || '0', 10),
      width: parseInt(item.face_width || '0', 10),
      x: parseInt(item.face_x || '0', 10),
      y: parseInt(item.face_y || '0', 10),
    },
  }
}

// ----------------- MESSAGES VIDES -----------------

const EMPTY_MESSAGES = [
  "Dommage, tu n'étais pas là...",
  "Aucune photo de toi, pourquoi t'es pas venu ?",
  "Absent(e) ce jour-là ? La prochaine fois, on t'attend !",
  "Zéro photo… T'as séché la soirée ou quoi ?",
  'Pas de trace de toi... Tu faisais quoi de beau ?',
  'On dirait que tu as raté un super moment !',
  'Tu nous as manqué ! Viens la prochaine fois ',
]

const getRandomEmptyMessage = () => {
  const index = Math.floor(Math.random() * EMPTY_MESSAGES.length)
  return EMPTY_MESSAGES[index]
}

// ----------------- COMPONENT -----------------

function RouteComponent() {
  const loaderData = Route.useLoaderData()
  const { albumId } = Route.useParams()
  const { albumTitle } = Route.useSearch()
  const userDeviceMobile = useUserDeviceMobile()

  // Toutes les photos de l'album (fast API)
  const userPhotos: Array<Photo> = useMemo(
    () => loaderData.map(mapItemToPhoto),
    [loaderData],
  )

  // Message aléatoire si aucune photo trouvée (mémorisé pour ne pas changer à chaque render)
  const emptyMessage = useMemo(() => getRandomEmptyMessage(), [])

  const albumPhotosMutation = useMutation({
    mutationFn: async () => {
      const response = await getImagesFromAlbum({
        data: { albumId: Number(albumId) },
      })
      return response.map(mapItemToPhoto)
    },
    onError: (error) => {
      toast.error("Impossible de charger les photos de l'album.")
      console.error(error)
    },
  })
  useEffect(() => {
    window.scrollTo(0, 0)
    albumPhotosMutation.mutate()
  }, [])

  const safeAlbumTitle = albumTitle ?? 'Inconnu'

  // Photos filtrées par l’IA (appel plus long, fait en background)

  // Toggle “Mes photos / Tout”
  const [showAlbumPhotos, setShowAlbumPhotos] = useState(false)

  // Photos effectivement affichées
  const photosToDisplay = albumPhotosMutation.isSuccess
    ? showAlbumPhotos
      ? albumPhotosMutation.data
      : userPhotos
    : userPhotos

  console.log('Photos to display:', photosToDisplay)
  console.log(albumPhotosMutation.isSuccess, showAlbumPhotos)

  const handleToggleAlbumPhotos = (value: boolean) => {
    console.log('Toggle album photos:', value)
    if (value && albumPhotosMutation.isPending) {
      // L'appel IA tourne encore en fond
      toast.info("Nous cherchons encore les photos de l'album…")
    }

    if (value && albumPhotosMutation.isError) {
      toast.error("Impossible d'afficher les photos de l'album pour le moment.")
      return
    }

    setShowAlbumPhotos(value)
  }

  // Gardé surtout pour le fallback de PhotoGallery (si on n'envoie pas onValidateTrainingSelection)
  const handleConfirmFace = (
    photoId: string | number,
    isConfirmed: boolean,
  ) => {
    console.log(
      `Photo ${photoId} ${
        isConfirmed ? 'confirmée' : 'non confirmée'
      } pour l'IA`,
    )

    if (isConfirmed) {
      toast.success("Photo ajoutée à l'entrainement de l'IA")
    } else {
      toast.info("Photo retirée de l'entrainement de l'IA")
    }
  }

  // Handler dédié pour le bouton “Utiliser ces photos pour l’IA”
  const handleValidateTrainingSelection = async (
    trainingPhotoIds: Array<string | number>,
  ) => {
    if (!trainingPhotoIds.length) {
      toast.info("Sélectionnez au moins une photo pour l'IA.")
      return
    }

    try {
      const faceIds = trainingPhotoIds.map((id) => Number(id))

      await upsertUserFaceCentroidMulti({
        data: { face_ids: faceIds },
      })

      toast.success(
        `${trainingPhotoIds.length} photo(s) envoyée(s) pour entraîner l'IA.`,
      )
    } catch (error) {
      console.error(error)
      toast.error("Impossible d'envoyer les photos pour l'IA.")
    }
  }

  // const handleDownloadSelected = async (
  //   selectedPhotoIds: Array<string | number>,
  //   _trainingPhotoIds: Array<string | number>
  // ) => {
  //   if (!selectedPhotoIds.length) {
  //     toast.info("Sélectionnez au moins une photo à télécharger.");
  //     return;
  //   }

  //   const targetPhotos = photosToDisplay.filter((photo) =>
  //     selectedPhotoIds.includes(photo.id)
  //   );

  //   if (!targetPhotos.length) {
  //     toast.error("Aucune photo trouvée pour le téléchargement.");
  //     return;
  //   }

  //   const loadingToast = toast.loading("Préparation du téléchargement…");

  //   try {
  //     const files = await Promise.all(
  //       targetPhotos.map(async (photo) => {
  //         const res = await fetch(photo.image_url);

  //         if (!res.ok) {
  //           throw new Error(`Impossible de télécharger la photo ${photo.id}`);
  //         }

  //         const contentType = res.headers.get("content-type") || "image/jpeg";
  //         const extension = contentType.split("/")[1]?.split(";")[0] || "jpg";

  //         const blob = await res.blob();
  //         return new File([blob], `photo_${photo.id}.${extension}`, {
  //           type: contentType,
  //         });
  //       })
  //     );

  //     toast.dismiss(loadingToast);

  //     // PARTAGE MOBILE (si supporté)
  //     console.log("User device mobile:", userDeviceMobile);
  //     if (
  //       userDeviceMobile &&
  //       typeof navigator !== "undefined" &&
  //       "canShare" in navigator &&
  //       (navigator as any).canShare({ files: files })
  //     ) {
  //       try {
  //         await (navigator as any).share({ files });
  //       } catch (error) {
  //         console.error("Erreur lors du partage :", error);
  //         toast.error("Le partage a échoué.");
  //       }
  //       return;
  //     }

  //     // FALLBACK : téléchargement classique (desktop / mobile sans Web Share)
  //     const link = document.createElement("a");
  //     link.style.display = "none";
  //     document.body.appendChild(link);

  //     for (const file of files) {
  //       const url = URL.createObjectURL(file);
  //       link.href = url;
  //       link.download = file.name;
  //       link.click();
  //       URL.revokeObjectURL(url);
  //     }

  //     toast.success(
  //       `${selectedPhotoIds.length} photo(s) en cours de téléchargement.`
  //     );
  //   } catch (error) {
  //     console.error(error);
  //     toast.dismiss(loadingToast);
  //     toast.error("Une erreur est survenue pendant le téléchargement.");
  //   }
  // };

  const handleDownloadSelected = async (
    selectedPhotoIds: Array<string | number>,
    trainingPhotoIds: Array<string | number>,
  ) => {
    const selectedPhoto = photosToDisplay.filter((photo) =>
      selectedPhotoIds.includes(photo.id),
    )
    const files = await Promise.all(
      selectedPhoto.map(async (photo) => {
        const imgRes = await fetch(photo.image_url)
        const imgArrayBuffer = await imgRes.arrayBuffer()
        return new File([imgArrayBuffer], `photo_${photo.id}.jpg`, {
          type:
            imgRes.headers.get('content-type') || 'application/octet-stream',
        })
      }),
    )

    if (
      // eslint-disable-next-line
      navigator.canShare &&
      navigator.canShare({ files: files }) &&
      userDeviceMobile
    ) {
      try {
        navigator
          .share({ files: files })
          .then(() => {
            console.log('SHARED')
          })
          .catch((error) => {
            console.error('Error sharing files:', error)
          })
      } catch (error) {
        toast.error(String(error))
        console.log(error)
      }
    } else {
      toast.info('Downloading manually !')
      const tempDownloadLink = document.createElement('a')
      tempDownloadLink.style.display = 'none'
      document.body.appendChild(tempDownloadLink)
      for (const file of files) {
        const imgUrl = URL.createObjectURL(file)
        tempDownloadLink.href = imgUrl
        tempDownloadLink.download = file.name
        tempDownloadLink.click()
      }
    }

    console.log(trainingPhotoIds)
    upsertUserFaceCentroidMulti({
      data: { face_ids: trainingPhotoIds as Array<number> },
    })

    toast.success(
      `${selectedPhotoIds.length} photo(s) en cours de téléchargement.\n
       ${trainingPhotoIds.length} photo(s) utilisée(s) pour l'IA.`,
    )
  }

  return (
    <>
      <PhotoGallery
        photos={photosToDisplay}
        albumTitle={safeAlbumTitle}
        onConfirmFace={handleConfirmFace}
        onDownloadSelected={handleDownloadSelected}
        onValidateTrainingSelection={handleValidateTrainingSelection}
        showAlbumPhotos={showAlbumPhotos}
        handleToggleAlbumPhotos={handleToggleAlbumPhotos}
        emptyMessage={userPhotos.length === 0 ? emptyMessage : undefined}
      />
    </>
  )
}
