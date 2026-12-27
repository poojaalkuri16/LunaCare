import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { and, desc, eq, gt, isNull } from 'drizzle-orm'
import type { db } from './db'
import { invitation } from './db/schema.ts'

type InvitationDatabase = typeof db
type InvitationStatus = 'active' | 'used' | 'expired' | 'revoked'

const INVITATION_LIFETIME_DAYS = 7
const MAX_INVITATION_CODE_LENGTH = 128

export function hashInvitationCode(code: string): string {
  return createHash('sha256').update(code, 'utf8').digest('hex')
}

export function createInvitationService(database: InvitationDatabase, now: () => Date = () => new Date()) {
  return {
    async create(createdBy: string) {
      const code = randomBytes(32).toString('base64url')
      const createdAt = now()
      const expiresAt = new Date(createdAt.getTime() + INVITATION_LIFETIME_DAYS * 24 * 60 * 60 * 1000)
      const id = randomUUID()

      await database.insert(invitation).values({
        id,
        codeHash: hashInvitationCode(code),
        createdBy,
        createdAt,
        expiresAt,
      })

      return { id, code, expiresAt: expiresAt.toISOString() }
    },

    async list(createdBy: string) {
      const listedAt = now()
      const rows = await database
        .select({
          id: invitation.id,
          createdAt: invitation.createdAt,
          expiresAt: invitation.expiresAt,
          usedAt: invitation.usedAt,
          revokedAt: invitation.revokedAt,
        })
        .from(invitation)
        .where(eq(invitation.createdBy, createdBy))
        .orderBy(desc(invitation.createdAt))

      return rows.map((row) => {
        const status: InvitationStatus = row.revokedAt
          ? 'revoked'
          : row.usedAt
            ? 'used'
            : row.expiresAt <= listedAt
              ? 'expired'
              : 'active'
        return {
          id: row.id,
          createdAt: row.createdAt.toISOString(),
          expiresAt: row.expiresAt.toISOString(),
          usedAt: row.usedAt?.toISOString() ?? null,
          revokedAt: row.revokedAt?.toISOString() ?? null,
          status,
        }
      })
    },

    async revoke(createdBy: string, id: string) {
      const revoked = await database
        .update(invitation)
        .set({ revokedAt: now() })
        .where(
          and(
            eq(invitation.id, id),
            eq(invitation.createdBy, createdBy),
            isNull(invitation.usedAt),
            isNull(invitation.revokedAt),
          ),
        )
        .returning({ id: invitation.id })
      return revoked.length === 1
    },

    async redeem(code: string | null | undefined) {
      if (!code || code.length > MAX_INVITATION_CODE_LENGTH) return false
      const redeemedAt = now()
      const redeemed = await database
        .update(invitation)
        .set({ usedAt: redeemedAt })
        .where(
          and(
            eq(invitation.codeHash, hashInvitationCode(code)),
            isNull(invitation.usedAt),
            isNull(invitation.revokedAt),
            gt(invitation.expiresAt, redeemedAt),
          ),
        )
        .returning({ id: invitation.id })
      return redeemed.length === 1
    },
  }
}
