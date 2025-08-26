import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Download,
  UserCheck,
  InfoIcon,
  Grid,
  LayoutList,
  House,
  Focus,
  Eye,
  EyeOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useUserDeviceMobile } from "@/hooks/useUserDeviceMobile";
import { PhotoCard } from "@/components/photoCard";
import { Link } from "@tanstack/react-router";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { set } from "zod";

export type ViewMode = "grid" | "column";

export interface Photo {
  id: string | number;
  image_url: string;
  confidence: number; // The distance value
  face_dimension: {
    height: number;
    width: number;
    x: number;
    y: number;
  };
}

interface PhotoGalleryProps {
  photos: Photo[];
  onConfirmFace: (photoId: string | number, isConfirmed: boolean) => void;
  onDownloadSelected?: (
    selectedPhotoIds: Array<string | number>,
    trainingPhotoIds: Array<string | number>
  ) => void;
  onEmphasizeFace?: (isEmphasized: boolean) => void; // Updated prop for face emphasis
}

export const PhotoGallery = ({
  photos,
  onConfirmFace,
  onDownloadSelected,
  onEmphasizeFace,
}: PhotoGalleryProps) => {
  const userDeviceMobile = useUserDeviceMobile();
  const [selection, setSelection] = useState<{
    selectedPhotos: Set<string | number>;
    trainingPhotos: Set<string | number>;
  }>({
    selectedPhotos: new Set(),
    trainingPhotos: new Set(),
  });

  const [viewMode, setViewMode] = useState<ViewMode>(
    userDeviceMobile ? "column" : "grid"
  );
  const [isFacesEmphasized, setIsFacesEmphasized] = useState(false);

  // Sort photos by confidence (lower distance = better match)
  const sortedPhotos = useMemo(() => {
    return [...photos].sort((a, b) => a.confidence - b.confidence);
  }, [photos]);

  const toggleSelection = (photoId: string | number) => {
    console.log("Selection of photo:", photoId);
    setSelection((prev) => {
      const newSelection = new Set(prev.selectedPhotos);
      const newTraining = new Set(prev.trainingPhotos);
      if (newSelection.has(photoId)) {
        newSelection.delete(photoId);
        newTraining.delete(photoId);
      } else {
        newSelection.add(photoId);
        newTraining.add(photoId);
      }
      return { selectedPhotos: newSelection, trainingPhotos: newTraining };
    });
  };

  const toggleTraining = (photoId: string | number) => {
    setSelection((prev) => {
      const newTraining = new Set(prev.trainingPhotos);
      if (newTraining.has(photoId)) {
        newTraining.delete(photoId);
        onConfirmFace(photoId, false);
      } else {
        newTraining.add(photoId);
        onConfirmFace(photoId, true);
      }
      return {
        selectedPhotos: prev.selectedPhotos,
        trainingPhotos: newTraining,
      };
    });
  };

  const handleDownload = () => {
    if (onDownloadSelected) {
      onDownloadSelected(
        Array.from(selection.selectedPhotos),
        Array.from(selection.trainingPhotos)
      );
    }
  };

  return (
    <div className="flex flex-col min-h-[100dvh]">
      {/* Fixed header with download button */}
      <div className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm border-b py-3 px-4">
        <div className="flex justify-between items-center">
          <div>
            <Link to="/dashboard">
              <Button size="icon" variant="outline">
                <House className="h-5 w-5" />
              </Button>
            </Link>
          </div>
          <div className="flex items-center space-x-2">
            {/* Face Emphasis Button with toggle */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant={isFacesEmphasized ? "default" : "outline"}
                    className={
                      isFacesEmphasized
                        ? "bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-200"
                        : ""
                    }
                    onClick={() => setIsFacesEmphasized((prev) => !prev)}
                  >
                    {isFacesEmphasized ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Focus className="h-5 w-5" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {isFacesEmphasized
                    ? "Masquer les visages"
                    : "Accentuer mon visage"}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <Button
              size="icon"
              variant="outline"
              onClick={() =>
                setViewMode(viewMode === "grid" ? "column" : "grid")
              }
            >
              {viewMode === "grid" ? (
                <LayoutList className="h-5 w-5" />
              ) : (
                <Grid className="h-5 w-5" />
              )}
            </Button>
            {selection.selectedPhotos.size > 0 && (
              <Button
                onClick={handleDownload}
                size="sm"
                variant="outline"
                className="ml-2"
              >
                <Download className="mr-1.5 h-4 w-4" />
                <span className="whitespace-nowrap">
                  {selection.selectedPhotos.size} sélectionnée
                  {selection.selectedPhotos.size > 1 ? "s" : ""}
                </span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* AI training info banner */}
      <div className="bg-blue-50 px-4 py-2 text-blue-800 text-sm flex items-center">
        <InfoIcon className="h-4 w-4 mr-2 flex-shrink-0" />
        <p>
          Les photos sélectionnées avec{" "}
          <UserCheck className="h-3 w-3 mx-1 inline" /> seront utilisées pour
          améliorer l'IA de reconnaissance.
        </p>
      </div>

      {/* Scrollable photo grid area */}
      <div className="flex-grow p-2 sm:p-4 overflow-auto">
        <div
          className={cn(
            viewMode === "grid"
              ? // ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 sm:gap-2 gap-1"
                "grid gap-1 sm:gap-2 grid-cols-2 sm:grid-cols-3"
              : "flex flex-col space-y-2"
          )}
        >
          {sortedPhotos.map((photo) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              viewMode={viewMode}
              isSelected={selection.selectedPhotos.has(photo.id)}
              isForTraining={selection.trainingPhotos.has(photo.id)}
              isFacesEmphasized={isFacesEmphasized}
              onSelect={() => toggleSelection(photo.id)}
              onToggleTraining={() => toggleTraining(photo.id)}
            />
          ))}
        </div>
      </div>

      {/* Fixed footer with download button */}
      <div className="sticky bottom-0 z-20 bg-background/95 backdrop-blur-sm border-t p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Switch
                checked={selection.trainingPhotos.size > 0}
                onCheckedChange={(checked) => {
                  if (!checked) {
                    // Unselect all photos for training
                    setSelection((prev) => ({
                      selectedPhotos: prev.selectedPhotos,
                      trainingPhotos: new Set(),
                    }));
                  } else {
                    // Select all download photos for training
                    setSelection((prev) => ({
                      selectedPhotos: prev.selectedPhotos,
                      trainingPhotos: new Set(prev.selectedPhotos),
                    }));
                  }
                }}
                id="training-mode"
              />
              <Label htmlFor="training-mode" className="text-sm">
                Utiliser {selection.trainingPhotos.size} photo
                {selection.trainingPhotos.size !== 1 ? "s" : ""} pour améliorer
                l'IA
              </Label>
            </div>
            <Badge variant="outline" className="text-xs">
              {selection.trainingPhotos.size}/{selection.selectedPhotos.size}
            </Badge>
          </div>

          <Button
            onClick={handleDownload}
            disabled={selection.selectedPhotos.size === 0}
            className="w-full"
            size="lg"
          >
            <Download className="mr-2 h-5 w-5" />
            Télécharger{" "}
            {selection.selectedPhotos.size > 0
              ? `(${selection.selectedPhotos.size})`
              : ""}
          </Button>
        </div>
      </div>
    </div>
  );
};
