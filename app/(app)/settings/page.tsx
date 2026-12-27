import type { Metadata } from 'next'
import { SettingsView } from '@/components/settings/settings-view'

export const metadata: Metadata = {
  title: 'Profile & Settings',
  description: 'Edit your profile, gentle targets, reminders, privacy preferences and local data backups.',
}

export default function SettingsPage() {
  return <SettingsView />
}
