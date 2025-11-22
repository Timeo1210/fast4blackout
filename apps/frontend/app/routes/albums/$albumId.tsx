import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { beforeLoadAuth } from "@/services/auth.api";
import {
  getUserFacesFromAlbum,
  upsertUserFaceCentroidMulti,
  getImagesFromAlbum,
} from "@/services/dashboard.api";

import { useUserDeviceMobile } from "@/hooks/useUserDeviceMobile";
import { PhotoGallery } from "@/components/photoGallery";
import type { Photo } from "@/components/photoGallery";

// ----------------- ROUTE -----------------

export const Route = createFileRoute("/albums/$albumId")({
  component: RouteComponent,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      albumTitle:
        typeof search.albumTitle === "string" && search.albumTitle.trim().length
          ? search.albumTitle
          : undefined,
    };
  },
  loader: async ({ params, location }) => {
    const { albumId } = params;
    await beforeLoadAuth(location.href);

    return getImagesFromAlbum({
      data: { albumId: Number(albumId) },
    });
  },
});

// ----------------- HELPERS -----------------

// Mapping commun pour transformer la réponse API en Photo pour la galerie.
const mapItemToPhoto = (item: any): Photo => {
  return {
    id: item.face_id || item.id,
    image_url: item.image_url,
    confidence: item.distance,
    face_dimension: {
      height: parseInt(item.face_height || "0", 10),
      width: parseInt(item.face_width || "0", 10),
      x: parseInt(item.face_x || "0", 10),
      y: parseInt(item.face_y || "0", 10),
    },
  };
};

// ----------------- COMPONENT -----------------

function RouteComponent() {
  const loaderData = Route.useLoaderData();
  const { authState } = Route.useRouteContext();
  const { albumId } = Route.useParams();
  const { albumTitle } = Route.useSearch();
  const userDeviceMobile = useUserDeviceMobile();

  const userId = authState?.isAuthenticated ? authState.user.id : "";

  // Toutes les photos de l’album (fast API)
  const allPhotos: Photo[] = useMemo(
    () => (loaderData ? loaderData.map(mapItemToPhoto) : []),
    [loaderData]
  );

  const safeAlbumTitle = albumTitle ?? "Inconnu";

  // Photos filtrées par l’IA (appel plus long, fait en background)
  const [userPhotos, setUserPhotos] = useState<Photo[]>([]);
  const [isLoadingUserPhotos, setIsLoadingUserPhotos] = useState(false);
  const [userPhotosError, setUserPhotosError] = useState<Error | null>(null);

  // Toggle “Toutes / Mes photos”
  const [showOnlyUserPhotos, setShowOnlyUserPhotos] = useState(false);

  // Fetch IA-filtered photos en arrière-plan au mount / changement d’album
  useEffect(() => {
    let cancelled = false;

    const loadUserPhotos = async () => {
      if (!userId) return; // pas connecté

      try {
        setIsLoadingUserPhotos(true);
        setUserPhotosError(null);

        const response = await getUserFacesFromAlbum({
          data: {
            albumId: Number(albumId),
            userId,
            threshold: 1.13,
          },
        });

        if (cancelled) return;

        const mapped = response.map(mapItemToPhoto);
        setUserPhotos(mapped);
      } catch (err) {
        if (cancelled) return;
        console.error(err);
        setUserPhotosError(
          err instanceof Error
            ? err
            : new Error("Erreur lors du chargement des photos IA")
        );
      } finally {
        if (!cancelled) {
          setIsLoadingUserPhotos(false);
        }
      }
    };

    loadUserPhotos();

    return () => {
      cancelled = true;
    };
  }, [albumId, userId]);

  // Photos effectivement affichées
  const photosToDisplay = showOnlyUserPhotos ? userPhotos : allPhotos;

  const handleToggleShowOnlyUserPhotos = (value: boolean) => {
    if (value && isLoadingUserPhotos && !userPhotos.length) {
      // L'appel IA tourne encore en fond
      toast.info("Nous cherchons encore vos photos dans l'album…");
    }

    if (value && userPhotosError) {
      toast.error(
        "Impossible d'afficher uniquement vos photos pour le moment."
      );
      // On ne bascule pas dans ce cas
      return;
    }

    setShowOnlyUserPhotos(value);
  };

  // Gardé surtout pour le fallback de PhotoGallery (si on n'envoie pas onValidateTrainingSelection)
  const handleConfirmFace = (
    photoId: string | number,
    isConfirmed: boolean
  ) => {
    console.log(
      `Photo ${photoId} ${
        isConfirmed ? "confirmée" : "non confirmée"
      } pour l'IA`
    );

    if (isConfirmed) {
      toast.success("Photo ajoutée à l'entrainement de l'IA");
    } else {
      toast.info("Photo retirée de l'entrainement de l'IA");
    }
  };

  // Handler dédié pour le bouton “Utiliser ces photos pour l’IA”
  const handleValidateTrainingSelection = async (
    trainingPhotoIds: Array<string | number>
  ) => {
    if (!trainingPhotoIds.length) {
      toast.info("Sélectionnez au moins une photo pour l'IA.");
      return;
    }

    try {
      const faceIds = trainingPhotoIds.map((id) => Number(id));

      await upsertUserFaceCentroidMulti({
        data: { face_ids: faceIds },
      });

      toast.success(
        `${trainingPhotoIds.length} photo(s) envoyée(s) pour entraîner l'IA.`
      );
    } catch (error) {
      console.error(error);
      toast.error("Impossible d'envoyer les photos pour l'IA.");
    }
  };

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
    trainingPhotoIds: Array<string | number>
  ) => {
    const selectedPhoto = photosToDisplay.filter((photo) =>
      selectedPhotoIds.includes(photo.id)
    );
    const files = await Promise.all(
      selectedPhoto.map(async (photo) => {
        const imgRes = await fetch(photo.image_url);
        const imgArrayBuffer = await imgRes.arrayBuffer();
        return new File([imgArrayBuffer], `photo_${photo.id}.jpg`, {
          type:
            imgRes.headers.get("content-type") || "application/octet-stream",
        });
      })
    );

    if (
      navigator.canShare &&
      navigator.canShare({ files: files }) &&
      userDeviceMobile
    ) {
      try {
        navigator
          .share({ files: files })
          .then(() => {
            console.log("SHARED");
          })
          .catch((error) => {
            console.error("Error sharing files:", error);
          });
      } catch (error) {
        toast.error(String(error));
        console.log(error);
      }
    } else {
      toast.info("Downloading manually !");
      const tempDownloadLink = document.createElement("a");
      tempDownloadLink.style.display = "none";
      document.body.appendChild(tempDownloadLink);
      for (const file of files) {
        const imgUrl = URL.createObjectURL(file);
        tempDownloadLink.href = imgUrl;
        tempDownloadLink.download = file.name;
        tempDownloadLink.click();
      }
    }

    console.log(trainingPhotoIds);
    upsertUserFaceCentroidMulti({
      data: { face_ids: trainingPhotoIds as number[] },
    });

    toast.success(
      `${selectedPhotoIds.length} photo(s) en cours de téléchargement.\n
       ${trainingPhotoIds.length} photo(s) utilisée(s) pour l'IA.`
    );
  };

  // Petit message pour le mode "Mes photos" en cours de chargement
  const showLoadingHint = showOnlyUserPhotos && isLoadingUserPhotos;

  return (
    <>
      {showLoadingHint && (
        <div className="px-4 py-2 text-center text-xs text-muted-foreground">
          Recherche de vos photos dans l&apos;album…
        </div>
      )}
      {showOnlyUserPhotos && !isLoadingUserPhotos && !userPhotos.length && (
        <div className="px-4 py-2 text-center text-xs text-muted-foreground">
          Aucune photo de vous n&apos;a été trouvée dans cet album.
        </div>
      )}

      <PhotoGallery
        photos={photosToDisplay}
        albumTitle={safeAlbumTitle}
        onConfirmFace={handleConfirmFace}
        onDownloadSelected={handleDownloadSelected}
        onValidateTrainingSelection={handleValidateTrainingSelection}
        showOnlyUserPhotos={showOnlyUserPhotos}
        onToggleShowOnlyUserPhotos={handleToggleShowOnlyUserPhotos}
        isLoadingUserPhotos={isLoadingUserPhotos}
      />
    </>
  );
}
