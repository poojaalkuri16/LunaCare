import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import type { db } from './db'
import * as schema from './db/schema.ts'
import { createAuthSecurityConfig, type AuthEnvironment } from './auth-policy.ts'
import { createInvitationService } from './invitation-service.ts'

type AuthDatabase = typeof db

export function createLunaAuth(database: AuthDatabase, env: AuthEnvironment = process.env) {
  const security = createAuthSecurityConfig(env)
  const invitations = createInvitationService(database)

  return betterAuth({
    database: drizzleAdapter(database, {
      provider: 'sqlite',
      schema,
    }),
    secret: security.secret,
    baseURL: security.baseURL,
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      minPasswordLength: 8,
    },
    trustedOrigins: security.trustedOrigins,
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      storage: 'database',
      customRules: {
        '/sign-up/email': { window: 60, max: 5 },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (_user, context) => {
            const code = context?.request?.headers.get('x-lunacare-invitation-code')
            return invitations.redeem(code)
          },
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    advanced: {
      defaultCookieAttributes: security.cookieAttributes,
    },
  })
}
