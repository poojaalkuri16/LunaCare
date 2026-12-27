import type { Metadata } from 'next'
import { InsightsView } from '@/components/insights/insights-view'

export const metadata: Metadata = {
  title: 'Insights & Progress',
  description: 'Your weekly PCOS wellness report, progress trends and calm, evidence-aligned health reading.',
}

export default function InsightsPage() {
  return <InsightsView />
}
