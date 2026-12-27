import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import {
  createAuthSecurityConfig,
  developmentTrustedOrigins,
  getSessionUser,
} from '../lib/auth-policy.ts'
import { isConfiguredInvitationOwner } from '../lib/invitation-access.ts'

const strongSecret = randomBytes(32).toString('base64url')

test('production requires a strong secret and an HTTPS authentication URL', () => {
  assert.throws(
    () => createAuthSecurityConfig({ NODE_ENV: 'production', BETTER_AUTH_URL: 'https://lunacare.example' }),
    /BETTER_AUTH_SECRET/,
  )
  assert.throws(
    () =>
      createAuthSecurityConfig({
        NODE_ENV: 'production',
        BETTER_AUTH_SECRET: strongSecret,
        BETTER_AUTH_URL: 'http://lunacare.example',
      }),
    /HTTPS/,
  )
  assert.throws(
    () =>
      createAuthSecurityConfig({
        NODE_ENV: 'production',
        BETTER_AUTH_SECRET: 's'.repeat(32),
        BETTER_AUTH_URL: 'https://lunacare.example',
      }),
    /entropy/,
  )
})

test('production trusts only the configured production origins and uses secure lax cookies', () => {
  const config = createAuthSecurityConfig({
    NODE_ENV: 'production',
    BETTER_AUTH_SECRET: strongSecret,
    BETTER_AUTH_URL: 'https://lunacare.example',
    VERCEL_PROJECT_PRODUCTION_URL: 'lunacare.vercel.app',
    VERCEL_URL: 'untrusted-preview.vercel.app',
  })

  assert.deepEqual(config.trustedOrigins, ['https://lunacare.example', 'https://lunacare.vercel.app'])
  assert.deepEqual(config.cookieAttributes, { sameSite: 'lax', secure: true })
})

test('development origin handling accepts local origins but ignores arbitrary and preview hosts', () => {
  const request = new Request('https://preview.vercel.app/api/auth', {
    headers: { origin: 'https://attacker.example', host: 'attacker.example', 'x-forwarded-host': 'attacker.example' },
  })
  const trusted = developmentTrustedOrigins(request)

  assert.deepEqual(trusted, ['http://localhost:3000', 'http://127.0.0.1:3000'])
  assert.ok(developmentTrustedOrigins(new Request('http://localhost:3001/api/auth')).includes('http://localhost:3001'))
})

test('invitation management is limited to the configured owner user ID', () => {
  assert.equal(isConfiguredInvitationOwner('owner-id', 'owner-id'), true)
  assert.equal(isConfiguredInvitationOwner('other-id', 'owner-id'), false)
  assert.equal(isConfiguredInvitationOwner('owner-id', undefined), false)
})

test('protected operations accept only sessions containing a user ID', () => {
  assert.equal(getSessionUser(null), null)
  assert.equal(getSessionUser({ user: null }), null)
  assert.equal(getSessionUser({ user: { id: '' } }), null)
  assert.deepEqual(getSessionUser({ user: { id: 'owner-id', name: 'Owner' } }), {
    id: 'owner-id',
    name: 'Owner',
  })
})
