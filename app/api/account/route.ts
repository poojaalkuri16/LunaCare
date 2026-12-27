import { NextResponse } from 'next/server'
import { auth, prepareDatabase } from '@/lib/auth'
import { getSessionUser } from '@/lib/auth-policy'
import { client } from '@/lib/db'

export async function DELETE(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'This request could not be verified.' }, { status: 403 })
  }

  await prepareDatabase()
  const session = await auth.api.getSession({ headers: request.headers })
  const user = getSessionUser(session)
  if (!user) {
    return NextResponse.json({ error: 'Please sign in again to delete your account.' }, { status: 401 })
  }

  if (Number(request.headers.get('content-length') ?? 0) > 1024) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 413 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Enter your email to confirm account deletion.' }, { status: 400 })
  }

  const confirmationEmail =
    typeof body === 'object' && body !== null && 'email' in body && typeof body.email === 'string'
      ? body.email.trim().toLowerCase()
      : ''
  if (!confirmationEmail || confirmationEmail.length > 254 || confirmationEmail !== user.email.toLowerCase()) {
    return NextResponse.json({ error: 'The email does not match the signed-in account.' }, { status: 400 })
  }

  try {
    const signOutResponse = await auth.api.signOut({ headers: request.headers, asResponse: true })
    if (!signOutResponse.ok) {
      return NextResponse.json({ error: 'Your session could not be closed. Please try again.' }, { status: 500 })
    }

    const transaction = await client.transaction('write')
    try {
      await transaction.execute({ sql: 'DELETE FROM wellness_data WHERE user_id = ?', args: [user.id] })
      await transaction.execute({ sql: 'DELETE FROM session WHERE user_id = ?', args: [user.id] })
      await transaction.execute({ sql: 'DELETE FROM account WHERE user_id = ?', args: [user.id] })
      await transaction.execute({ sql: 'DELETE FROM verification WHERE identifier = ?', args: [user.email] })
      await transaction.execute({ sql: 'DELETE FROM user WHERE id = ?', args: [user.id] })
      await transaction.commit()
    } catch (error) {
      await transaction.rollback()
      throw error
    }

    const response = NextResponse.json({ ok: true })
    for (const cookie of signOutResponse.headers.getSetCookie()) {
      response.headers.append('set-cookie', cookie)
    }
    return response
  } catch (error) {
    console.log('[v0] Account deletion failed:', error)
    return NextResponse.json({ error: 'Your account could not be deleted right now. Please try again.' }, { status: 500 })
  }
}
