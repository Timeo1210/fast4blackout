import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { UploadFile } from "@/components/uploadFile";
import {
  beforeLoadAuth,
  updateUserOnboardingStatus,
} from "@/services/auth.api";
import { Button } from "@/components/ui/button";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { getUserFacesFromAllAlbumsSchema } from "@/services/dashboard.schema";
import {
  getUserFacesFromAllAlbums,
  upsertUserFaceCentroidMulti,
} from "@/services/dashboard.api";
import { toast } from "sonner";
import { PhotoGallery } from "@/components/photoGallery";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/on-boarding")({
  component: OnBoardingComponent,
  beforeLoad: beforeLoadAuth("/on-boarding"),
});

function OnBoardingComponent() {
  const [step, setStep] = useState(1);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const getUserFacesFromAllAlbumsMutation = useMutation({
    // TODO: explain this
    mutationFn: (data: getUserFacesFromAllAlbumsSchema) =>
      getUserFacesFromAllAlbums({ data }),
    onError: (error: any) => {
      toast.error(
        `Erreur lors de la récupération des visages : ${error.message}`
      );
    },
    onSuccess: (response) => {
      if (response.length === 0) {
        toast.error("No faces found in the uploaded photo.");
        return;
      }

      queryClient.resetQueries();
    },
  });
  const selectedFacesIdsRef = useRef<Set<string | number>>(new Set());

  const handleUploadSuccess = () => {
    if (step === 2) {
      getUserFacesFromAllAlbumsMutation.mutate({ limit: 50, threshold: 1.13 });
    }
    if (step === 3) {
      const selectedFacesIds = Array.from(selectedFacesIdsRef.current);
      (async () => {
        if (selectedFacesIds.length > 0) {
          // Do something with the selected photo IDs
          await upsertUserFaceCentroidMulti({
            data: {
              face_ids: selectedFacesIds as number[],
            },
          });
        }
        await updateUserOnboardingStatus({ data: { isOnboarded: true } });
      })()
        .then(() => {
          navigate({ to: "/dashboard" });
        })
        .catch((error) => {
          toast.error(
            `Erreur lors de la mise à jour du statut : ${error.message}`
          );
        });
      return;
    }
    if (step === 4) {
      navigate({ to: "/dashboard" });
      return;
    }
    setStep((prev) => prev + 1);
  };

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
        );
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
        );
      case 3:
        return (
          <>
            {/* Header */}
            <div className="text-center space-y-2 mb-6">
              <p className="text-lg text-muted-foreground">
                Sélectionne les photos où tu apparais pour améliorer la
                reconnaissance.
              </p>
            </div>

            {/* Loading state */}
            {getUserFacesFromAllAlbumsMutation.isPending && (
              <div className="flex items-center justify-center gap-3 py-16">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Analyse des photos…
                </span>
              </div>
            )}

            {/* Content */}
            {getUserFacesFromAllAlbumsMutation.isSuccess && (
              <>
                {/* Sticky top action bar */}
                <div className="sticky top-3 z-30 mb-4">
                  <div className="mx-auto max-w-6xl rounded-2xl border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-sm">
                    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2 p-2">
                      <div className="px-2 py-1 text-sm text-muted-foreground">
                        Confirme ta sélection quand tu es prêt·e.
                      </div>

                      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                        <Button
                          className="w-full sm:w-auto"
                          onClick={() => handleUploadSuccess()}
                        >
                          {/* raw HTML for icon if you prefer */}
                          <span className="inline-block mr-2" aria-hidden>
                            ✔️
                          </span>
                          Valider la sélection
                        </Button>

                        <Button
                          variant="outline"
                          className="w-full sm:w-auto"
                          onClick={() => handleUploadSuccess()}
                        >
                          <span className="inline-block mr-2" aria-hidden>
                            🙈
                          </span>
                          Ma tête n'apparaît pas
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
                    parentGetSelection={(selectedPhotoIds) => {
                      selectedFacesIdsRef.current = selectedPhotoIds;
                    }}
                  />
                </div>
              </>
            )}
          </>
        );
    }
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8 max-w-2xl">
      <div className="flex flex-col items-center gap-6">
        <h1 className="text-3xl font-bold tracking-tight">On&nbsp;Boarding</h1>
        <div className="w-full text-center">{renderStep(step)}</div>
      </div>
    </div>
  );
}
