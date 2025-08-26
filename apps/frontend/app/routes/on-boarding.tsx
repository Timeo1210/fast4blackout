import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { UploadFile } from "@/components/uploadFile";
import { beforeLoadAuth } from "@/services/auth.api";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/on-boarding")({
  component: OnBoardingComponent,
  beforeLoad: beforeLoadAuth("/on-boarding"),
});

function OnBoardingComponent() {
  const [step, setStep] = useState(1);
  const navigate = useNavigate();

  const handleUploadSuccess = () => {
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
              Pour utiliser Fast4Blackout, nous avons besoin de deux photos de
              toi :
              <br />
              Une sans sourire et une avec le sourire.
            </p>
            <p className="text-lg text-center mt-4">
              N'hésite pas à utiliser la caméra de ton téléphone&nbsp;!
              <br />
              Prends-toi de face avec une bonne luminosité.
            </p>

            <Button
              variant="default"
              className="mt-4"
              onClick={() => setStep(2)}
            >
              Commencer
            </Button>
          </>
        );
      case 2:
        return (
          <>
            <p className="text-lg">
              Upload une photo de ton visage <b>sans aucun</b> sourire.
            </p>
            <p>La photo ne sera pas conservée.</p>
            <UploadFile key="step-1" onUploadSuccess={handleUploadSuccess} />
            <p className="text-sm text-gray-500">
              Le traitement de la photo peut prendre entre 15 et 30 secondes.
            </p>
          </>
        );
      case 3:
        return (
          <>
            <p className="text-lg">
              Upload une photo de votre visage <b>avec un</b> sourire.
            </p>
            <p>La photo ne sera pas conservée.</p>
            <UploadFile key="step-2" onUploadSuccess={handleUploadSuccess} />
            <p className="text-sm text-gray-500">
              Le traitement de la photo peut prendre entre 15 et 30 secondes.
            </p>
          </>
        );
      case 4:
        return (
          <>
            <p className="text-lg text-center font-semibold">
              Merci d'avoir envoyé tes photos&nbsp;!
              <br />
              Tu peux maintenant utiliser Fast4Blackout 🚀
            </p>

            <p className="text-base text-center mt-4 leading-relaxed">
              Au début, tu risques d'avoir quelques faux positifs ou images
              manquantes.
              <br />
              <br />
              <span className="font-semibold">Pas de panique&nbsp;!</span>
              <br />
              <br />
              Télécharge simplement quelques photos de toi : plus tu en ajoutes,
              plus l'IA s'améliorera.
              <br />
              Après 5 à 10 photos, elle sera capable de te reconnaître presque
              partout.
            </p>

            <Button
              variant="default"
              className="mt-4"
              onClick={handleUploadSuccess}
            >
              Voir les albums
            </Button>
          </>
        );
    }
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8 max-w-2xl">
      <div className="flex flex-col items-center gap-6">
        <h1 className="text-2xl font-bold">On Boarding</h1>
        <div className="w-full text-center">{renderStep(step)}</div>
      </div>
    </div>
  );
}
