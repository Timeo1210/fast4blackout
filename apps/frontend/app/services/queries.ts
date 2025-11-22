import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import type { UseSuspenseQueryResult } from "@tanstack/react-query";
import { getUser } from "./auth.api";
import { getAlbums, getCoverPhotoForAlbums } from "./dashboard.api";

export const authQueries = {
  all: ["auth"],
  user: () =>
    queryOptions({
      queryKey: [...authQueries.all, "user"],
      queryFn: () => getUser(),
    }),
};

export const useAuthentification = () => {
  return useSuspenseQuery(authQueries.user());
};

export const useAuthenticatedUser = () => {
  const authQuery = useAuthentification();

  if (authQuery.data.isAuthenticated === false) {
    throw new Error("User is not authenticated!");
  }

  return authQuery as UseSuspenseQueryResult<typeof authQuery.data>;
};

export const albumsQueries = {
  all: ["albums"],
  albums: () =>
    queryOptions({
      queryKey: [...albumsQueries.all],
      queryFn: () => getAlbums(),
    }),
  coverImages: (albumIds: number[]) =>
    queryOptions({
      queryKey: [...albumsQueries.all, "coverImages", { albumIds }],
      queryFn: () => getCoverPhotoForAlbums({ data: { albumIds } }),
    }),
};

export const useAlbums = () => {
  return useSuspenseQuery(albumsQueries.albums());
};

export const useAlbumsCoverImages = (albumIds: number[]) => {
  return useSuspenseQuery(albumsQueries.coverImages(albumIds));
};
