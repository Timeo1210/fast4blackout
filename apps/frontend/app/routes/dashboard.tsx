import { beforeLoadAuth } from "@/services/auth.api";
import { useAlbums, useAlbumsCoverImages } from "@/services/queries";
import { createFileRoute } from "@tanstack/react-router";
import { AlbumCard } from "@/components/albumCard";
import { Loader2 } from "lucide-react";
import { SignOutButton } from "@/components/auth/SignOut";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard")({
  component: RouteComponent,
  beforeLoad: beforeLoadAuth("/dashboard"),
});

function RouteComponent() {
  const { data: albums, error, isLoading } = useAlbums();
  const { data: albumCoverImages, error: coverImageError } =
    useAlbumsCoverImages(albums?.data?.map((album) => album.id) || []);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center p-4 text-red-500">Error: {error.message}</div>
    );
  }

  if (coverImageError) {
    toast.error(`Error loading album cover images: ${coverImageError.message}`);
  }

  // Sort albums by creation date (most recent first)
  const sortedAlbums = [...(albums?.data || [])].sort((a, b) => {
    const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return dateB - dateA; // Sort in descending order (most recent first) ASCENDING FOR NOW
  });

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8">
      <div className="flex gap-5">
        <h1 className="text-2xl font-bold mb-6">Albums de BlackOut</h1>
        <SignOutButton />
      </div>

      <div className="grid grid-cols-1 max-w-7xl justify-items-center gap-4 sm:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
        {sortedAlbums.map((album) => (
          <AlbumCard
            key={album.id}
            id={album.id}
            name={album.name}
            albumUrl={album.album_url}
            coverImageUrl={
              albumCoverImages?.find(
                (img: { album_id: any }) => img.album_id === album.id
              )?.image_url || null
            }
            createdAt={album.created_at}
          />
        ))}
      </div>
    </div>
  );
}
