import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { Facebook, ExternalLink } from "lucide-react";

interface AlbumCardProps {
  id: number;
  name: string;
  albumUrl: string;
  createdAt: string | null;
}

export const AlbumCard = ({
  id,
  name,
  albumUrl,
  createdAt,
}: AlbumCardProps) => {
  const formattedDate = createdAt
    ? new Date(createdAt).toLocaleDateString()
    : "No date";

  return (
    <div className="w-full h-[180px] max-w-[280px] p-4 border rounded-lg shadow-sm hover:shadow-md transition-shadow flex flex-col">
      <div className="flex-grow overflow-hidden">
        <h3 className="font-medium break-words line-clamp-3 mb-0">{name}</h3>
        <p className="text-sm text-gray-500">{formattedDate}</p>
      </div>
      <div className=" flex justify-center mt-auto w-full">
        <div className="flex flex-col gap-2 max-w-[200px]">
          <Button asChild variant="default" size="sm">
            <Link to="/albums/$albumId" params={{ albumId: String(id) }}>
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
            <Facebook className="w-4 h-4 mr-1.5 text-blue-600" />
            Ouvrir sur Facebook
            <ExternalLink className="w-3 h-3 ml-1.5 opacity-50 group-hover:opacity-100 transition-opacity" />
          </Button>
        </div>
      </div>
    </div>
  );
};
