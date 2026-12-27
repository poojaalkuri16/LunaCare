import { NextResponse } from 'next/server'
import { auth, prepareDatabase } from '@/lib/auth'
import { getSessionUser } from '@/lib/auth-policy'
import { createEmptyDataFor, parseStoredData, sanitizeWellnessData } from '@/lib/data'
import { isConfiguredInvitationOwner } from '@/lib/invitation-access'
import { createLegacyWellnessMigrationService } from '@/lib/legacy-wellness-migration'
import { client } from '@/lib/db'

async function readUser(request: Request) {
  await prepareDatabase()
  const session = await auth.api.getSession({ headers: request.headers })
  return getSessionUser(session)
}

function isOwner(userId: string): boolean {
  return isConfiguredInvitationOwner(userId, process.env.LUNACARE_OWNER_USER_ID)
}

export async function GET(request: Request) {
  const user = await readUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to continue.' }, { status: 401 })
  }
  return NextResponse.json(
    { canImport: isOwner(user.id) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'This request could not be verified.' }, { status: 403 })
  }

  const user = await readUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to continue.' }, { status: 401 })
  }
  if (!isOwner(user.id)) {
    return NextResponse.json({ error: 'This account cannot import the legacy journal.' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }
  const data = typeof body === 'object' && body !== null && 'data' in body
    ? (body as { data?: unknown }).data
    : undefined
  if (data === undefined) {
    return NextResponse.json({ error: 'Legacy journal data is required.' }, { status: 400 })
  }

  try {
    const migration = await createLegacyWellnessMigrationService(
      client,
      process.env.LUNACARE_OWNER_USER_ID,
      {
        sanitize: sanitizeWellnessData,
        parse: parseStoredData,
        emptyFor: createEmptyDataFor,
      },
    ).migrate(user.id, user.name, data)
    if (migration === 'not-owner') {
      return NextResponse.json({ error: 'This account cannot import the legacy journal.' }, { status: 403 })
    }
    if (migration === 'existing-data') {
      return NextResponse.json(
        { error: 'This account already has wellness data; the legacy journal was not imported.' },
        { status: 409 },
      )
    }
    return NextResponse.json({ ok: true, verified: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[LunaCare] Legacy wellness import failed:', error)
    return NextResponse.json({ error: 'The legacy journal could not be safely imported.' }, { status: 500 })
  }
}
