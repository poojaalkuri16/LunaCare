import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from '../lib/db/schema.ts'
import { createLunaAuth } from '../lib/auth-factory.ts'
import { createInvitationService } from '../lib/invitation-service.ts'

async function createAuthTestDatabase(client) {
  const statements = [
    `CREATE TABLE user (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      email_verified INTEGER NOT NULL DEFAULT 0,
      image TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )`,
    `CREATE TABLE session (
      id TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      ip_address TEXT,
      user_agent TEXT,
      user_id TEXT NOT NULL
    )`,
    `CREATE TABLE account (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      access_token TEXT,
      refresh_token TEXT,
      id_token TEXT,
      access_token_expires_at INTEGER,
      refresh_token_expires_at INTEGER,
      scope TEXT,
      password TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )`,
    `CREATE TABLE verification (
      id TEXT PRIMARY KEY,
      identifier TEXT NOT NULL,
      value TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )`,
    `CREATE TABLE rate_limit (
      id TEXT PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      count INTEGER NOT NULL,
      last_request INTEGER NOT NULL
    )`,
    `CREATE TABLE invitation (
      id TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL UNIQUE,
      created_by TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      used_at INTEGER,
      revoked_at INTEGER
    )`,
  ]
  for (const sql of statements) await client.execute(sql)
}

test('invited signup is single-use and preserves secure login sessions', async () => {
  const client = createClient({ url: 'file::memory:' })
  try {
    await createAuthTestDatabase(client)
    const database = drizzle(client, { schema })
    await database.insert(schema.user).values({
      id: 'owner-id',
      name: 'Owner',
      email: 'owner@example.test',
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    const { code } = await createInvitationService(database).create('owner-id')
    const auth = createLunaAuth(database, {
      NODE_ENV: 'production',
      BETTER_AUTH_SECRET: randomBytes(32).toString('base64url'),
      BETTER_AUTH_URL: 'https://lunacare.example',
    })
    const request = (path, body, invitationCode) =>
      auth.handler(
        new Request(`https://lunacare.example/api/auth/${path}`, {
          method: 'POST',
          headers: {
            origin: 'https://lunacare.example',
            'x-forwarded-for': '203.0.113.10',
            'content-type': 'application/json',
            ...(invitationCode ? { 'x-lunacare-invitation-code': invitationCode } : {}),
          },
          body: JSON.stringify(body),
        }),
      )

    const candidates = [
      { name: 'Owner', email: 'owner@example.test', password: 'test-password-123' },
      { name: 'Second user', email: 'second@example.test', password: 'test-password-456' },
    ]
    const signups = await Promise.all(candidates.map((candidate) => request('sign-up/email', candidate, code)))
    const successfulSignups = signups
      .map((response, index) => ({ response, candidate: candidates[index] }))
      .filter(({ response }) => response.status === 200)
    assert.equal(successfulSignups.length, 1, 'only one concurrent initial signup should succeed')
    const { response: signup, candidate: registeredAccount } = successfulSignups[0]
    assert.equal(signup.status, 200, await signup.clone().text())

    const setCookies = signup.headers.getSetCookie()
    const sessionCookie = setCookies.find((cookie) => cookie.includes('session_token'))
    assert.ok(sessionCookie)
    assert.match(sessionCookie, /HttpOnly/i)
    assert.match(sessionCookie, /Secure/i)
    assert.match(sessionCookie, /SameSite=Lax/i)

    const cookiePair = sessionCookie.split(';', 1)[0]
    const session = await auth.api.getSession({ headers: new Headers({ cookie: cookiePair }) })
    assert.equal(session?.user.email, registeredAccount.email)
    assert.equal(await auth.api.getSession({ headers: new Headers() }), null)

    const login = await request('sign-in/email', {
      email: registeredAccount.email,
      password: registeredAccount.password,
    })
    assert.equal(login.status, 200, await login.clone().text())
    const loginSessionCookie = login.headers.getSetCookie().find((cookie) => cookie.includes('session_token'))
    assert.ok(loginSessionCookie)
    const loginCookiePair = loginSessionCookie.split(';', 1)[0]
    assert.ok(await auth.api.getSession({ headers: new Headers({ cookie: loginCookiePair }) }))

    const signOut = await auth.handler(
      new Request('https://lunacare.example/api/auth/sign-out', {
        method: 'POST',
        headers: {
          origin: 'https://lunacare.example',
          'x-forwarded-for': '203.0.113.10',
          cookie: loginCookiePair,
        },
      }),
    )
    assert.equal(signOut.status, 200)
    assert.equal(await auth.api.getSession({ headers: new Headers({ cookie: loginCookiePair }) }), null)

    const secondSignup = await request('sign-up/email', {
      name: 'Second user',
      email: 'third@example.test',
      password: 'test-password-789',
    }, code)
    assert.notEqual(secondSignup.status, 200)

    const invalidInvitationSignup = await request(
      'sign-up/email',
      { name: 'Uninvited user', email: 'uninvited@example.test', password: 'test-password-789' },
      'not-a-valid-invitation',
    )
    assert.notEqual(invalidInvitationSignup.status, 200)

    for (const attempt of [5, 6]) {
      const rateLimitedSignup = await request(
        'sign-up/email',
        {
          name: 'Rate limit test',
          email: `rate-limit-${attempt}@example.test`,
          password: 'test-password-789',
        },
        'not-a-valid-invitation',
      )
      if (attempt === 6) assert.equal(rateLimitedSignup.status, 429)
      else assert.notEqual(rateLimitedSignup.status, 429)
    }
  } finally {
    await client.close()
  }
})
