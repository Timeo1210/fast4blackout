import { Button } from '@/components/ui/button'
import type { PeriodFilter } from '@/services/user-images.schema'

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  week: 'Semaine',
  month: 'Mois',
  all: 'Tout',
}

interface PeriodDropdownProps {
  value: PeriodFilter
  onChange: (period: PeriodFilter) => void
}

export function PeriodDropdown({ value, onChange }: PeriodDropdownProps) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-full border bg-muted/30 p-0.5">
      {(['week', 'month', 'all'] as const).map((period) => (
        <Button
          key={period}
          size="sm"
          variant={value === period ? 'secondary' : 'ghost'}
          className="rounded-full px-3 text-xs h-7"
          onClick={() => onChange(period)}
        >
          {PERIOD_LABELS[period]}
        </Button>
      ))}
    </div>
  )
}
