import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { AppShell } from '@/components/app-shell'
import { getSession, prepareDatabase } from '@/lib/auth'
import { getSessionUser } from '@/lib/auth-policy'
import { LunaProvider } from '@/lib/store'
import { loadWellnessData } from '@/lib/wellness'

export default async function AppLayout({ children }: { children: ReactNode }) {
  await prepareDatabase()
  const session = await getSession()
  const user = getSessionUser(session)
  if (!user) redirect('/sign-in')

  const initialData = await loadWellnessData(user.id, user.name)

  return (
    <LunaProvider
      initialData={initialData}
      account={{ name: user.name, email: user.email }}
    >
      <AppShell>{children}</AppShell>
    </LunaProvider>
  )
}
