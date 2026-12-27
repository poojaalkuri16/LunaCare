import assert from 'node:assert/strict'
import test from 'node:test'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from '../lib/db/schema.ts'
import { createInvitationService, hashInvitationCode } from '../lib/invitation-service.ts'

async function createInvitationTestDatabase(client) {
  await client.execute(`CREATE TABLE user (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    email_verified INTEGER NOT NULL DEFAULT 0,
    image TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`)
  await client.execute(`CREATE TABLE invitation (
    id TEXT PRIMARY KEY,
    code_hash TEXT NOT NULL UNIQUE,
    created_by TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER,
    revoked_at INTEGER
  )`)
  const database = drizzle(client, { schema })
  await database.insert(schema.user).values({
    id: 'owner-id',
    name: 'Owner',
    email: 'owner@example.test',
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  return database
}

test('invitation codes are returned once while only their hashes are stored', async () => {
  const client = createClient({ url: 'file::memory:' })
  try {
    const database = await createInvitationTestDatabase(client)
    const service = createInvitationService(database)
    const created = await service.create('owner-id')
    const [stored] = await database.select().from(schema.invitation)

    assert.ok(created.code.length >= 40)
    assert.equal(stored.codeHash, hashInvitationCode(created.code))
    assert.notEqual(stored.codeHash, created.code)
    assert.equal((await service.list('owner-id'))[0].status, 'active')
  } finally {
    await client.close()
  }
})

test('expired and revoked invitations cannot be redeemed', async () => {
  const client = createClient({ url: 'file::memory:' })
  try {
    const database = await createInvitationTestDatabase(client)
    let now = new Date('2026-01-01T00:00:00.000Z')
    const service = createInvitationService(database, () => now)
    const expired = await service.create('owner-id')
    now = new Date(expired.expiresAt)
    assert.equal(await service.redeem(expired.code), false)
    assert.equal((await service.list('owner-id')).find((item) => item.id === expired.id).status, 'expired')

    now = new Date('2026-01-01T00:00:00.000Z')
    const revoked = await service.create('owner-id')
    assert.equal(await service.revoke('owner-id', revoked.id), true)
    assert.equal(await service.redeem(revoked.code), false)
    assert.equal((await service.list('owner-id')).find((item) => item.id === revoked.id).status, 'revoked')
    assert.equal(await service.revoke('other-owner', revoked.id), false)
  } finally {
    await client.close()
  }
})

test('an invitation can be redeemed only once, including concurrent attempts', async () => {
  const client = createClient({ url: 'file::memory:' })
  try {
    const database = await createInvitationTestDatabase(client)
    const service = createInvitationService(database)
    const created = await service.create('owner-id')

    const attempts = await Promise.all([
      service.redeem(created.code),
      service.redeem(created.code),
    ])
    assert.equal(attempts.filter(Boolean).length, 1)
    assert.equal((await service.list('owner-id'))[0].status, 'used')
  } finally {
    await client.close()
  }
})
