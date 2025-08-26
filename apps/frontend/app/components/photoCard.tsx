import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, X, UserCheck, UserX } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ViewMode, Photo } from "./photoGallery";
import { useCallback, useState } from "react";

interface PhotoCardProps {
  photo: Photo;
  viewMode: ViewMode;
  isSelected: boolean;
  isForTraining: boolean;
  isFacesEmphasized: boolean;
  onSelect: () => void;
  onToggleTraining: () => void;
}

export const PhotoCard = ({
  photo,
  viewMode,
  isSelected,
  isForTraining,
  isFacesEmphasized,
  onSelect,
  onToggleTraining,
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
  });

  const imgDimensionsRef = useCallback(
    (node: HTMLImageElement) => {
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
        };
        if (photo.id === 4320) {
          console.log(newImgDimensions);
          console.log(photo.face_dimension);
        }
        setImgDimensions(newImgDimensions);
      }
    },
    [viewMode]
  );

  const getFacialAreaClientStyle = () => {
    const facialAreaClient = {
      x:
        imgDimensions.naturalDims.width === 0
          ? 0
          : (imgDimensions.clientDims.width / imgDimensions.naturalDims.width) *
            photo.face_dimension.x,
      y:
        imgDimensions.naturalDims.height === 0
          ? 0
          : (imgDimensions.clientDims.height /
              imgDimensions.naturalDims.height) *
            photo.face_dimension.y,
      width:
        imgDimensions.naturalDims.width === 0
          ? 0
          : (imgDimensions.clientDims.width / imgDimensions.naturalDims.width) *
            photo.face_dimension.width,
      height:
        imgDimensions.naturalDims.height === 0
          ? 0
          : (imgDimensions.clientDims.height /
              imgDimensions.naturalDims.height) *
            photo.face_dimension.height,
    };
    return {
      width: `${facialAreaClient.width}px`,
      height: `${facialAreaClient.height}px`,
      top: `${facialAreaClient.y}px`,
      left: `${facialAreaClient.x}px`,
    };
  };
  // Format confidence for display (assuming lower is better)
  const confidenceDisplay = photo.confidence.toFixed(2);

  // Color mapping based on confidence
  const getConfidenceColor = () => {
    if (photo.confidence < 0.8)
      return "bg-green-100 text-green-800 border-green-200";
    if (photo.confidence < 1)
      return "bg-yellow-100 text-yellow-800 border-yellow-200";
    if (photo.confidence < 1.12)
      return "bg-orange-100 text-orange-800 border-orange-200";
    if (photo.confidence < 1.3) return "bg-black text-white border-white";
    return "bg-red-100 text-red-800 border-red-200";
  };

  return (
    <div className="w-full h-auto flex items-center justify-center">
      <Card
        className={cn(
          "group overflow-hidden transition-all duration-200 hover:shadow-md py-1 px-1",
          isSelected ? "sm:ring-2 ring-1 ring-primary shadow-md" : "",
          viewMode === "column" ? "max-w-2xl mx-auto w-full" : ""
        )}
      >
        {/* Card content */}
        <div className="relative">
          <div
            // className="absolute z-10 border-blue-500 bg-blue-500/10 rounded-full pointer-events-none"
            className="absolute z-10 border-yellow-500 border-[1px] pointer-events-none"
            style={{
              display: isFacesEmphasized ? "block" : "none",
              ...getFacialAreaClientStyle(),
            }}
          ></div>
          {/* Touch target for selection */}
          <button
            className="absolute inset-0 w-full h-full z-15 focus:outline-none"
            onClick={onSelect}
            aria-label={
              isSelected ? "Désélectionner la photo" : "Sélectionner la photo"
            }
            aria-pressed={isSelected}
          />

          {/* Image container with dynamic aspect ratio based on view mode */}
          <div
            className={cn(
              "relative",
              // viewMode === "grid" ? "pt-[100%]" : "w-full"
              viewMode === "grid" ? "w-full h-auto" : "w-full h-auto"
            )}
          >
            <img
              src={photo.image_url}
              alt="Photo"
              className={cn(
                "rounded-lg",
                viewMode === "grid"
                  ? // ? "absolute top-0 left-0 w-full h-full object-cover"
                    "w-full h-auto object-cover"
                  : "w-full h-auto object-contain"
              )}
              loading="lazy"
              ref={imgDimensionsRef}
            />

            {/* Overlay for selected state */}
            {isSelected && (
              <div
                className={cn(
                  "absolute inset-0 z-10 rounded-xl",
                  isForTraining ? "bg-blue-500/10" : "bg-primary/10"
                )}
              />
            )}

            {/* Selection indicator - position differently based on view mode */}
            <div
              className={cn(
                "absolute top-2 right-2 z-20 transition-opacity",
                isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              )}
            >
              <Button
                size="icon"
                variant={isSelected ? "destructive" : "secondary"}
                className={cn(
                  "rounded-full shadow-sm",
                  viewMode === "column" ? "h-9 w-9" : "h-7 w-7"
                )}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect();
                }}
              >
                {isSelected ? (
                  <X
                    className={viewMode === "column" ? "h-5 w-5" : "h-4 w-4"}
                  />
                ) : (
                  <Check
                    className={viewMode === "column" ? "h-5 w-5" : "h-4 w-4"}
                  />
                )}
              </Button>
            </div>

            {/* AI Training indicator - position differently based on view mode */}
            {isSelected && (
              <div className="absolute top-2 left-2 z-20">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        variant={isForTraining ? "default" : "outline"}
                        className={cn(
                          "rounded-full shadow-sm",
                          viewMode === "column" ? "h-9 w-9" : "h-7 w-7",
                          isForTraining
                            ? "bg-blue-100 text-blue-600 hover:bg-blue-200 border-blue-200"
                            : "bg-white/80 text-gray-400 hover:text-gray-700"
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTraining();
                        }}
                      >
                        {isForTraining ? (
                          <UserCheck
                            className={
                              viewMode === "column" ? "h-5 w-5" : "h-4 w-4"
                            }
                          />
                        ) : (
                          <UserX
                            className={
                              viewMode === "column" ? "h-5 w-5" : "h-4 w-4"
                            }
                          />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {isForTraining
                        ? "Cette photo sera utilisée pour l'IA - Cliquer pour exclure"
                        : "Photo exclue de l'entrainement IA - Cliquer pour inclure"}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            )}
          </div>

          {/* Footer with confidence - position differently based on view mode */}
          <div
            className={cn(
              "z-10 rounded-lg",
              viewMode === "grid"
                ? "absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/60 via-black/40 to-transparent"
                : "mt-2 p-2"
            )}
          >
            <div className="flex items-center justify-start">
              <Badge
                variant="outline"
                className={cn(
                  "font-medium border",
                  getConfidenceColor(),
                  viewMode === "column" ? "text-sm" : "text-xs"
                )}
                aria-label={photo.confidence.toFixed(5)}
              >
                {confidenceDisplay}
              </Badge>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};
