import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth/auth-form'
import { getSession, prepareDatabase } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your private LunaCare wellness space to pick up your cycles, meals and reflections.',
}

export default async function SignInPage() {
  await prepareDatabase()
  const session = await getSession()
  if (session?.user) redirect('/home')
  return <AuthForm mode="sign-in" />
}
