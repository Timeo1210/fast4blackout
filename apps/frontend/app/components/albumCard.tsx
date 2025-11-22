import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { ImageOff, ExternalLink } from "lucide-react";
import { siFacebook } from "simple-icons";
import { SimpleIconComponent } from "@/components/ui/simple-icon";
import { useState } from "react";

interface AlbumCardProps {
  id: number;
  name: string;
  albumUrl: string;
  coverImageUrl: string | null;
  createdAt: string | null;
}

export const AlbumCard = ({
  id,
  name,
  albumUrl,
  coverImageUrl,
  createdAt,
}: AlbumCardProps) => {
  const formattedDate = createdAt
    ? new Date(createdAt).toLocaleDateString()
    : "No date";

  const [isImageUrlValid, setIsImageUrlValid] = useState(true);

  return (
    <div className="w-full h-[320px] max-w-[280px] border rounded-lg shadow-sm hover:shadow-md transition-shadow flex flex-col overflow-hidden">
      {/* Cover Image */}
      <Link
        to="/albums/$albumId"
        params={{ albumId: String(id) }}
        search={{ albumTitle: name }}
      >
        <div className="h-[160px] w-full bg-gray-100 flex items-center justify-center overflow-hidden">
          {coverImageUrl && isImageUrlValid ? (
            <img
              src={coverImageUrl}
              alt={`Cover image for ${name}`}
              className="w-full h-full object-cover"
              loading="lazy"
              onLoad={() => setIsImageUrlValid(true)}
              onError={() => setIsImageUrlValid(false)}
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-gray-400">
              <ImageOff className="w-8 h-8 mb-2" />
              <span className="text-sm">No cover image</span>
            </div>
          )}
        </div>
      </Link>

      {/* Content */}
      <div className="flex-grow p-4 flex flex-col">
        <div className="flex-grow overflow-hidden">
          <h3 className="font-medium break-words line-clamp-2 mb-1">{name}</h3>
          {/* <p className="text-sm text-gray-500">{formattedDate}</p> */}
        </div>
        <div className=" flex justify-center mt-auto w-full">
          <div className="flex flex-col gap-2 max-w-[200px]">
            <Button asChild variant="default" size="sm">
              <Link
                to="/albums/$albumId"
                params={{ albumId: String(id) }}
                search={{ albumTitle: name }}
              >
                Voir mes Photos
              </Link>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(albumUrl, "_blank")}
              className="hover:bg-blue-50 hover:border-blue-200 transition-colors group"
              aria-label={`Open ${name} album on Facebook in a new tab`}
            >
              <SimpleIconComponent
                icon={siFacebook}
                className="w-4 h-4 mr-1.5 text-blue-600"
              />
              Ouvrir sur Facebook
              <ExternalLink className="w-3 h-3 ml-1.5 opacity-50 group-hover:opacity-100 transition-opacity" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
