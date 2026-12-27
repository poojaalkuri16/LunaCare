import type { Metadata } from 'next'
import { Dashboard } from '@/components/dashboard'

export const metadata: Metadata = {
  title: 'Home',
  description: 'Your daily wellness space — score, cycle, nutrition, symptoms and gentle habits.',
}

export default function HomePage() {
  return <Dashboard />
}
