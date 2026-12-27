import type { Metadata } from 'next'
import { PeriodTracker } from '@/components/periods/period-tracker'

export const metadata: Metadata = {
  title: 'Period Tracker',
  description: 'Log periods, understand your cycle day, gentle delays, history and an estimated lunar cycle map.',
}

export default function PeriodsPage() {
  return <PeriodTracker />
}
