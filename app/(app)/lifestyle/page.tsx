import type { Metadata } from 'next'
import { LifestyleTracker } from '@/components/lifestyle/lifestyle-tracker'

export const metadata: Metadata = {
  title: 'Lifestyle',
  description: 'Hydration, sleep, movement, stress, gentle habits, medications and a private wellness journal.',
}

export default function LifestylePage() {
  return <LifestyleTracker />
}
