import { createFileRoute, Link } from '@tanstack/react-router'
import { Loader2, Camera } from 'lucide-react'
import { toast } from 'sonner'
import { beforeLoadAuth } from '@/services/auth.api'
import { useAlbums, useAlbumsCoverImages } from '@/services/queries'
import { AlbumCard } from '@/components/albumCard'
import { SignOutButton } from '@/components/auth/SignOut'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/dashboard')({
  component: RouteComponent,
  beforeLoad: beforeLoadAuth('/dashboard'),
})

function RouteComponent() {
  const { data: albums, error, isLoading } = useAlbums()
  const { data: albumCoverImages, error: coverImageError } =
    useAlbumsCoverImages(albums.map((album) => album.id))

  // eslint-disable-next-line
  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center p-4 text-red-500">Error: {error.message}</div>
    )
  }

  if (coverImageError) {
    toast.error(`Error loading album cover images: ${coverImageError.message}`)
  }

  // Sort albums by creation date (most recent first)
  const sortedAlbums = [...albums].sort((a, b) => {
    const dateA = a.created_at ? new Date(a.created_at).getTime() : 0
    const dateB = b.created_at ? new Date(b.created_at).getTime() : 0
    return dateB - dateA // Sort in descending order (most recent first) ASCENDING FOR NOW
  })

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center gap-4 mb-6">
        <h1 className="text-2xl font-bold">Albums de BlackOut</h1>
        <div className="flex items-center gap-2 ml-auto">
          <Link to="/my-photos" search={{ period: 'all' }}>
            <Button variant="outline" size="sm">
              <Camera className="h-4 w-4 mr-2" />
              Mes Photos
            </Button>
          </Link>
          <SignOutButton />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {sortedAlbums.map((album) => (
          <AlbumCard
            key={album.id}
            id={album.id}
            name={album.name}
            albumUrl={album.album_url}
            coverImageUrl={
              albumCoverImages.find(
                (img: { album_id: any }) => img.album_id === album.id,
              )?.image_url || null
            }
            createdAt={album.created_at}
          />
        ))}
      </div>
    </div>
  )
}
