import { NextResponse } from 'next/server'
import { auth, prepareDatabase } from '@/lib/auth'
import { getSessionUser } from '@/lib/auth-policy'
import { loadWellnessData, saveWellnessData, WellnessPayloadError } from '@/lib/wellness'

async function readSession(request: Request) {
  await prepareDatabase()
  return auth.api.getSession({ headers: request.headers })
}

export async function GET(request: Request) {
  const session = await readSession(request)
  const user = getSessionUser(session)
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to open your records.' }, { status: 401 })
  }
  try {
    const data = await loadWellnessData(user.id, user.name)
    return NextResponse.json({ data })
  } catch (error) {
    console.log('[v0] Failed to load wellness data:', error)
    return NextResponse.json({ error: 'Your records could not be loaded right now.' }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  const session = await readSession(request)
  const user = getSessionUser(session)
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to save your records.' }, { status: 401 })
  }
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }
  const data = typeof body === 'object' && body !== null ? (body as { data?: unknown }).data : undefined
  try {
    const result = await saveWellnessData(user.id, data)
    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    if (error instanceof WellnessPayloadError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.log('[v0] Failed to save wellness data:', error)
    return NextResponse.json({ error: 'Your change could not be saved right now.' }, { status: 500 })
  }
}
