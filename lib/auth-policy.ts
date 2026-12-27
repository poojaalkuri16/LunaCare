export interface AuthEnvironment {
  NODE_ENV?: string
  BETTER_AUTH_SECRET?: string
  BETTER_AUTH_URL?: string
  VERCEL_PROJECT_PRODUCTION_URL?: string
}

type CookieAttributes = {
  sameSite: 'lax' | 'none'
  secure: true
}

export interface AuthSecurityConfig {
  secret?: string
  baseURL?: string
  trustedOrigins: string[] | ((request?: Request) => Array<string | null | undefined>)
  cookieAttributes: CookieAttributes
}

const MIN_SECRET_BYTES = 32
const LOCAL_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000']
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]'])

function secureProductionUrl(value: string, variableName: string): URL {
  let url: URL
  try {
    const urlValue = /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`
    url = new URL(urlValue)
  } catch {
    throw new Error(`${variableName} must be a valid HTTPS URL in production.`)
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error(`${variableName} must be a valid HTTPS URL in production.`)
  }
  return url
}

function hasStrongSecret(value: string): boolean {
  if (Buffer.byteLength(value, 'utf8') < MIN_SECRET_BYTES) return false
  const estimatedEntropy = value.length * Math.log2(new Set(value).size)
  return estimatedEntropy >= 120
}

export function developmentTrustedOrigins(request?: Request): string[] {
  const origins = new Set(LOCAL_ORIGINS)
  if (!request) return [...origins]

  for (const candidate of [request.url, request.headers.get('origin')]) {
    if (!candidate) continue
    try {
      const url = new URL(candidate)
      if (
        LOCAL_HOSTNAMES.has(url.hostname) &&
        (url.protocol === 'http:' || url.protocol === 'https:')
      ) {
        origins.add(url.origin)
      }
    } catch {
      // Invalid request origins remain untrusted.
    }
  }
  return [...origins]
}

export function createAuthSecurityConfig(env: AuthEnvironment): AuthSecurityConfig {
  const isProduction = env.NODE_ENV === 'production'
  const secret = env.BETTER_AUTH_SECRET

  if (secret && !hasStrongSecret(secret)) {
    throw new Error(`BETTER_AUTH_SECRET must be at least ${MIN_SECRET_BYTES} bytes and have at least 120 estimated bits of entropy.`)
  }

  if (!isProduction) {
    return {
      secret,
      baseURL: env.BETTER_AUTH_URL ?? 'http://localhost:3000',
      trustedOrigins: developmentTrustedOrigins,
      cookieAttributes: { sameSite: 'none', secure: true },
    }
  }

  if (!secret || !hasStrongSecret(secret)) {
    throw new Error(
      `BETTER_AUTH_SECRET must be configured with at least ${MIN_SECRET_BYTES} bytes and 120 estimated bits of entropy in production.`,
    )
  }

  const configuredBaseURL =
    env.BETTER_AUTH_URL ??
    (env.VERCEL_PROJECT_PRODUCTION_URL
      ? secureProductionUrl(env.VERCEL_PROJECT_PRODUCTION_URL, 'VERCEL_PROJECT_PRODUCTION_URL').origin
      : undefined)
  if (!configuredBaseURL) {
    throw new Error('BETTER_AUTH_URL or VERCEL_PROJECT_PRODUCTION_URL must be configured in production.')
  }

  const baseURL = secureProductionUrl(configuredBaseURL, 'BETTER_AUTH_URL')
  const trustedOrigins = new Set([baseURL.origin])
  if (env.VERCEL_PROJECT_PRODUCTION_URL) {
    trustedOrigins.add(secureProductionUrl(env.VERCEL_PROJECT_PRODUCTION_URL, 'VERCEL_PROJECT_PRODUCTION_URL').origin)
  }

  return {
    secret,
    baseURL: baseURL.origin,
    trustedOrigins: [...trustedOrigins],
    cookieAttributes: { sameSite: 'lax', secure: true },
  }
}

export function getSessionUser<TUser extends { id: string }>(
  session: { user?: TUser | null } | null | undefined,
): TUser | null {
  const user = session?.user
  return user?.id ? user : null
}
