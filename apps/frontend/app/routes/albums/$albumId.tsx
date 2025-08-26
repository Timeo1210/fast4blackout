import { beforeLoadAuth } from "@/services/auth.api";
import {
  getUserFacesFromAlbum,
  upsertUserFaceCentroidMulti,
} from "@/services/dashboard.api";
import { createFileRoute } from "@tanstack/react-router";
import { PhotoGallery } from "@/components/photoGallery";
import { toast } from "sonner";
import { useUserDeviceMobile } from "@/hooks/useUserDeviceMobile";

export const Route = createFileRoute("/albums/$albumId")({
  component: RouteComponent,
  // beforeLoad: ({ location }) => beforeLoadAuth(location.href), // TODO: Fix this maybe issue with tanstack router
  loader: async ({ params, context, location }) => {
    const { albumId } = params;
    await beforeLoadAuth(location.href)({ context });

    return getUserFacesFromAlbum({
      data: {
        albumId: Number(albumId),
        userId: context.authState.isAuthenticated
          ? context.authState.user.id
          : "",
        threshold: 1.13,
      },
    });
  },
});

function RouteComponent() {
  const loaderData = Route.useLoaderData();
  const userDeviceMobile = useUserDeviceMobile();

  const { data } = loaderData;

  // Format photos for the gallery
  const photos =
    data?.map((item) => ({
      id: item.face_id,
      image_url: item.image_url,
      confidence: item.distance,
      face_dimension: {
        height: parseInt(item.face_height),
        width: parseInt(item.face_width),
        x: parseInt(item.face_x),
        y: parseInt(item.face_y),
      },
    })) || [];

  const handleConfirmFace = (
    photoId: string | number,
    isConfirmed: boolean
  ) => {
    // Implement face confirmation logic here
    console.log(
      `Photo ${photoId} ${isConfirmed ? "confirmed" : "unconfirmed"} for AI training`
    );

    // You can add API call here to update the status in the database
    // For now, just show a toast
    if (isConfirmed) {
      toast.success("Photo ajoutée à l'entrainement de l'IA");
    } else {
      toast.info("Photo retirée de l'entrainement de l'IA");
    }
  };

  const handleDownloadSelected = async (
    selectedPhotoIds: Array<string | number>,
    trainingPhotoIds: Array<string | number>
  ) => {
    const selectedPhoto = photos.filter((photo) =>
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

  return (
    <PhotoGallery
      photos={photos}
      onConfirmFace={handleConfirmFace}
      onDownloadSelected={handleDownloadSelected}
    />
  );
}
