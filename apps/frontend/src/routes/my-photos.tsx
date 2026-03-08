import { createFileRoute } from '@tanstack/react-router'
import { Suspense } from 'react'
import { Loader2 } from 'lucide-react'
import { beforeLoadAuth } from '@/services/auth.api'
import {
  MyPhotosSearchSchema,
  type PeriodFilter,
} from '@/services/user-images.schema'
import { MyPhotosPage } from '@/components/my-photos/MyPhotosPage'

export const Route = createFileRoute('/my-photos')({
  component: RouteComponent,

  // Protection de la route (authentification requise)
  beforeLoad: beforeLoadAuth('/my-photos'),

  // Validation des search params
  validateSearch: (search: Record<string, unknown>) => {
    const result = MyPhotosSearchSchema.safeParse(search)
    return result.success ? result.data : { period: 'all' as PeriodFilter }
  },
})

function RouteComponent() {
  const { period } = Route.useSearch()

  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }
    >
      <MyPhotosPage initialPeriod={period} />
    </Suspense>
  )
}
