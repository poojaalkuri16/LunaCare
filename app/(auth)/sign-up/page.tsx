import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth/auth-form'
import { getSession, prepareDatabase } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Create your account',
  description: 'Create a private LunaCare account to keep your cycles, meals and reflections in sync.',
}

export default async function SignUpPage() {
  await prepareDatabase()
  const session = await getSession()
  if (session?.user) redirect('/home')
  return <AuthForm mode="sign-up" />
}
