import { NextResponse } from 'next/server'
import { auth, prepareDatabase } from '@/lib/auth'
import { isConfiguredInvitationOwner } from '@/lib/invitation-access'
import { createInvitationService } from '@/lib/invitation-service'
import { getSessionUser } from '@/lib/auth-policy'
import { db } from '@/lib/db'

type OwnerAccess =
  | { allowed: true; userId: string }
  | { allowed: false; response: NextResponse }

function isSameOrigin(request: Request): boolean {
  return request.headers.get('origin') === new URL(request.url).origin
}

async function requireOwner(request: Request): Promise<OwnerAccess> {
  await prepareDatabase()
  const session = await auth.api.getSession({ headers: request.headers })
  const user = getSessionUser(session)
  if (!user) {
    return {
      allowed: false,
      response: NextResponse.json({ error: 'Please sign in to manage invitations.' }, { status: 401 }),
    }
  }

  const ownerId = process.env.LUNACARE_OWNER_USER_ID
  if (!ownerId) {
    return {
      allowed: false,
      response: NextResponse.json({ error: 'Invitation management is not configured.' }, { status: 503 }),
    }
  }
  if (!isConfiguredInvitationOwner(user.id, ownerId)) {
    return {
      allowed: false,
      response: NextResponse.json({ error: 'You are not allowed to manage invitations.' }, { status: 403 }),
    }
  }
  return { allowed: true, userId: user.id }
}

export async function GET(request: Request) {
  const access = await requireOwner(request)
  if (!access.allowed) return access.response

  const invitations = await createInvitationService(db).list(access.userId)
  return NextResponse.json({ invitations })
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'This request could not be verified.' }, { status: 403 })
  }
  const access = await requireOwner(request)
  if (!access.allowed) return access.response

  const invitation = await createInvitationService(db).create(access.userId)
  return NextResponse.json(invitation, { status: 201 })
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'This request could not be verified.' }, { status: 403 })
  }
  const access = await requireOwner(request)
  if (!access.allowed) return access.response

  const id = new URL(request.url).searchParams.get('id')
  if (!id || id.length > 64) {
    return NextResponse.json({ error: 'Select an invitation to revoke.' }, { status: 400 })
  }

  const revoked = await createInvitationService(db).revoke(access.userId, id)
  if (!revoked) {
    return NextResponse.json({ error: 'That invitation is no longer available to revoke.' }, { status: 409 })
  }
  return NextResponse.json({ ok: true })
}
