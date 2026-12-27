import 'server-only'
import { db, ensureSchema } from '@/lib/db'
import { createLunaAuth } from './auth-factory'

export const auth = createLunaAuth(db)

export async function getSession() {
  const { headers } = await import('next/headers')
  return auth.api.getSession({ headers: await headers() })
}

export async function prepareDatabase() {
  await ensureSchema()
}
