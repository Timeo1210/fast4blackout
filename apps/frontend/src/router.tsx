import { ErrorComponent, createRouter } from '@tanstack/react-router'

import { ZodError } from 'zod'
import { MutationCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { fromError } from 'zod-validation-error'
import { routerWithQueryClient } from '@tanstack/react-router-with-query'

// Import the generated route tree
import { routeTree } from './routeTree.gen'

function parseZodError(error: Error) {
  try {
    return new ZodError(JSON.parse(error.message))
  } catch {}
}

// Create a new router instance
export const getRouter = () => {
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5min
        retry: 0,
        refetchOnWindowFocus: false,
      },
    },
    mutationCache: new MutationCache({
      onError: (error: unknown) => {
        if (error instanceof Error) {
          const zodError = parseZodError(error)
          if (zodError) {
            toast.error(fromError(zodError, { maxIssuesInMessage: 2 }).message)
            return
          }

          toast.error(error.message)
        } else if (typeof error === 'string') {
          toast.error(error)
        }
      },
    }),
  })
  const router = routerWithQueryClient(
    createRouter({
      routeTree,
      defaultPreload: 'intent',
      defaultErrorComponent: ErrorComponent,
      defaultNotFoundComponent: () => 'Not found!',
      context: { queryClient },
      scrollRestoration: true,
    }),
    queryClient,
  )

  return router
}
