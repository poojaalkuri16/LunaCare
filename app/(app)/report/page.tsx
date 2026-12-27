import type { Metadata } from 'next'
import { HealthReportView } from '@/components/report/health-report-view'

export const metadata: Metadata = {
  title: 'Health Report',
  description: 'Prepare for your doctor visit with a clear summary of your cycle, symptoms, nutrition and lifestyle.',
}

export default function ReportPage() {
  return <HealthReportView />
}
