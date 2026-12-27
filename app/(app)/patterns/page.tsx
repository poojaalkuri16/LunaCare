import type { Metadata } from 'next'
import { PatternsView } from '@/components/patterns/patterns-view'

export const metadata: Metadata = {
  title: 'My Body Patterns',
  description: 'Gentle food, symptom and lifestyle correlations from your own logs — patterns, not verdicts.',
}

export default function PatternsPage() {
  return <PatternsView />
}
