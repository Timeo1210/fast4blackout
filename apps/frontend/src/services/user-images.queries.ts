import {
  useSuspenseInfiniteQuery,
  useMutation,
  useQueryClient,
  infiniteQueryOptions,
  type InfiniteData,
} from '@tanstack/react-query'
import { getUserImages, confirmFace, rejectFace } from './user-images.api'
import type {
  PeriodFilter,
  GetUserImagesResponse,
  UserImageWithUrl,
} from './user-images.schema'

// Type pour les données infinies en cache
type InfiniteUserImagesData = InfiniteData<GetUserImagesResponse, number>

// Nombre de photos par page (configurable via .env)
const PAGE_SIZE = parseInt(import.meta.env.VITE_MY_PHOTOS_PAGE_SIZE ?? '50', 10)

// Query keys hierarchiques
export const userImagesQueries = {
  all: ['user-images'] as const,

  list: (period: PeriodFilter) =>
    infiniteQueryOptions({
      queryKey: [...userImagesQueries.all, 'list', { period }],
      queryFn: ({ pageParam }) =>
        getUserImages({ data: { period, page: pageParam, limit: PAGE_SIZE } }),
      initialPageParam: 1,
      getNextPageParam: (lastPage, allPages) => {
        // Calculer le nombre total de photos chargées
        const loadedCount = allPages.reduce(
          (acc, page) => acc + page.pageConfirmed + page.pagePossible,
          0,
        )
        // S'il reste des photos à charger
        const totalInDb = lastPage.totalConfirmed + lastPage.totalPossible
        const hasMore = loadedCount < totalInDb
        return hasMore ? allPages.length + 1 : undefined
      },
      staleTime: 1000 * 60 * 5, // 5 minutes
    }),
}

// Type pour les données agrégées de toutes les pages
export interface AggregatedUserImages {
  confirmed: UserImageWithUrl[]
  possible: UserImageWithUrl[]
  totalConfirmed: number
  totalPossible: number
}

// Hook pour recuperer les images de l'utilisateur avec pagination infinie
export const useUserImages = (period: PeriodFilter) => {
  const query = useSuspenseInfiniteQuery(userImagesQueries.list(period))

  // Agréger les données de toutes les pages
  // Les totaux viennent de la première page (ils sont identiques sur toutes les pages)
  const firstPage = query.data.pages[0]
  const aggregatedData: AggregatedUserImages = {
    confirmed: query.data.pages.flatMap((page) => page.confirmed),
    possible: query.data.pages.flatMap((page) => page.possible),
    // Totaux réels depuis la BDD (via le RPC)
    totalConfirmed: firstPage?.totalConfirmed ?? 0,
    totalPossible: firstPage?.totalPossible ?? 0,
  }

  return {
    data: aggregatedData,
    fetchNextPage: query.fetchNextPage,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
  }
}

// Hook pour confirmer un visage avec optimistic update
export const useConfirmFace = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (faceId: number) => confirmFace({ data: { faceId } }),

    onMutate: async (faceId) => {
      // Annuler les requetes en cours
      await queryClient.cancelQueries({ queryKey: userImagesQueries.all })

      // Sauvegarder l'etat precedent pour rollback
      const previousData = queryClient.getQueriesData<InfiniteUserImagesData>({
        queryKey: userImagesQueries.all,
      })

      // Optimistic update: deplacer de "possible" vers "confirmed"
      queryClient.setQueriesData<InfiniteUserImagesData>(
        { queryKey: userImagesQueries.all },
        (old) => {
          if (!old?.pages) return old

          // Trouver la face dans toutes les pages
          let faceToMove: UserImageWithUrl | undefined
          let sourcePageIndex = -1

          for (let i = 0; i < old.pages.length; i++) {
            const found = old.pages[i].possible.find(
              (img) => img.face_id === faceId,
            )
            if (found) {
              faceToMove = found
              sourcePageIndex = i
              break
            }
          }

          if (!faceToMove || sourcePageIndex === -1) return old

          // Créer les nouvelles pages avec la mise à jour
          const newPages = old.pages.map((page, index) => {
            if (index === 0) {
              // Ajouter au début des confirmed de la première page
              return {
                ...page,
                confirmed: [
                  { ...faceToMove!, match_tier: 'confirmed' as const },
                  ...page.confirmed,
                ],
                possible:
                  index === sourcePageIndex
                    ? page.possible.filter((img) => img.face_id !== faceId)
                    : page.possible,
                totalConfirmed: page.totalConfirmed + 1,
                totalPossible: page.totalPossible - 1,
              }
            } else if (index === sourcePageIndex) {
              // Retirer de la page source
              return {
                ...page,
                possible: page.possible.filter((img) => img.face_id !== faceId),
                totalConfirmed: page.totalConfirmed + 1,
                totalPossible: page.totalPossible - 1,
              }
            } else {
              // Mettre à jour les totaux sur les autres pages
              return {
                ...page,
                totalConfirmed: page.totalConfirmed + 1,
                totalPossible: page.totalPossible - 1,
              }
            }
          })

          return {
            ...old,
            pages: newPages,
          }
        },
      )

      return { previousData }
    },

    onError: (_err, _faceId, context) => {
      // Rollback en cas d'erreur
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
    },

    onSettled: () => {
      // Invalider pour rafraichir les donnees
      queryClient.invalidateQueries({ queryKey: userImagesQueries.all })
    },
  })
}

// Hook pour rejeter un visage avec optimistic update
export const useRejectFace = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (faceId: number) => rejectFace({ data: { faceId } }),

    onMutate: async (faceId) => {
      await queryClient.cancelQueries({ queryKey: userImagesQueries.all })

      const previousData = queryClient.getQueriesData<InfiniteUserImagesData>({
        queryKey: userImagesQueries.all,
      })

      // Optimistic update: retirer de la liste "possible"
      queryClient.setQueriesData<InfiniteUserImagesData>(
        { queryKey: userImagesQueries.all },
        (old) => {
          if (!old?.pages) return old

          // Créer les nouvelles pages avec la mise à jour
          const newPages = old.pages.map((page) => ({
            ...page,
            possible: page.possible.filter((img) => img.face_id !== faceId),
            totalPossible: page.totalPossible - 1,
          }))

          return {
            ...old,
            pages: newPages,
          }
        },
      )

      return { previousData }
    },

    onError: (_err, _faceId, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: userImagesQueries.all })
    },
  })
}
