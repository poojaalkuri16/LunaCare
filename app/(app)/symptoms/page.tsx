import type { Metadata } from 'next'
import { SymptomTracker } from '@/components/symptoms/symptom-tracker'

export const metadata: Metadata = {
  title: 'Symptoms',
  description: 'A gentle daily PCOS symptom journal with weekly trends, monthly view and historical comparison.',
}

export default function SymptomsPage() {
  return <SymptomTracker />
}
