'use client'

import { Check, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Brand } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authClient } from '@/lib/auth-client'
import { parseStoredData, STORAGE_KEY } from '@/lib/data'
import { migrateLegacyJournal } from '@/lib/legacy-journal-client'
import { cn } from '@/lib/utils'

type Mode = 'sign-in' | 'sign-up'

type FieldErrors = Partial<Record<'name' | 'email' | 'password' | 'confirmPassword' | 'invitationCode', string>>

interface AuthError {
  message?: string
  code?: string
  status?: number
}

const COPY: Record<Mode, { eyebrow: string; title: string; description: string; submit: string; asideTitle: string; asideBody: string }> = {
  'sign-in': {
    eyebrow: 'Welcome back',
    title: 'Step back into your rhythm.',
    description: 'Sign in to open your LunaCare space — your cycles, meals and reflections are just as you left them.',
    submit: 'Sign in',
    asideTitle: 'Your body keeps its own time.',
    asideBody: 'LunaCare helps you notice the rhythm, so you can care for it a little more gently.',
  },
  'sign-up': {
    eyebrow: 'Create your space',
    title: 'Begin gently.',
    description: 'One private account keeps your cycles, meals and reflections in sync across your devices.',
    submit: 'Create my account',
    asideTitle: 'Your body keeps its own time.',
    asideBody: 'LunaCare helps you notice the rhythm, so you can care for it a little more gently.',
  },
}

const PROMISES = [
  'Stored privately in your own account',
  'Export a JSON backup whenever you like',
  'No ads, no health-data analytics, no third parties',
]

function describeAuthError(error: AuthError): string {
  if (error.status === 429) return 'Too many attempts. Please wait a moment and try again.'
  if (error.code === 'USER_ALREADY_EXISTS' || error.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL') {
    return 'An account with this email already exists. Try signing in instead.'
  }
  if (error.code === 'INVALID_EMAIL_OR_PASSWORD') return 'That email and password do not match our records.'
  if (error.code === 'PASSWORD_TOO_SHORT') return 'Use a password with at least 8 characters.'
  if (error.code === 'INVALID_EMAIL') return 'Enter a valid email address.'
  return error.message || 'Something went wrong. Please try again.'
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter()
  const copy = COPY[mode]
  const isSignUp = mode === 'sign-up'

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [invitationCode, setInvitationCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return

    const cleanName = name.trim()
    const cleanEmail = email.trim().toLowerCase()
    const nextErrors: FieldErrors = {}

    if (isSignUp && cleanName.length < 2) nextErrors.name = 'Please tell us what to call you.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) nextErrors.email = 'Enter a valid email address.'
    if (isSignUp) {
      if (password.length < 8) nextErrors.password = 'Use at least 8 characters.'
      if (confirmPassword !== password) nextErrors.confirmPassword = 'Passwords do not match yet.'
      if (!invitationCode) nextErrors.invitationCode = 'Enter your invitation code.'
    } else if (password.length === 0) {
      nextErrors.password = 'Enter your password.'
    }

    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setFormError(null)
    setSubmitting(true)
    try {
      if (isSignUp) {
        const { error } = await authClient.signUp.email(
          { name: cleanName, email: cleanEmail, password },
          { headers: { 'x-lunacare-invitation-code': invitationCode } },
        )
        if (error) {
          setFormError(describeAuthError(error))
          return
        }
        setInvitationCode('')
      } else {
        const { error } = await authClient.signIn.email({ email: cleanEmail, password })
        if (error) {
          setFormError(describeAuthError(error))
          return
        }
        const migration = await migrateLegacyJournal({
          storageKey: STORAGE_KEY,
          parseData: parseStoredData,
        })
        if (migration === 'failed') {
          toast.error('Your saved browser journal could not be safely imported. It remains on this device.')
        }
      }

      router.replace('/home')
      router.refresh()
    } catch {
      setFormError('Could not reach LunaCare right now. Check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      <div className="mx-auto grid min-h-[calc(100vh-2.5rem)] w-full max-w-6xl gap-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
        <aside className="hidden flex-col justify-between gap-10 rounded-[2.5rem] border border-sage/25 bg-sage-soft/70 p-10 lg:flex">
          <Brand href="/" />
          <div className="max-w-md">
            <p className="eyebrow text-sage-deep">{isSignUp ? 'A private wellness space' : 'Welcome back'}</p>
            <h2 className="display mt-3 text-4xl leading-[1.08] text-foreground">
              {isSignUp ? 'A softer way to understand your body.' : 'Your space is right where you left it.'}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-foreground/75 sm:text-base">
              {isSignUp
                ? 'One account keeps your cycle notes, meals, check-ins and the patterns between them in one calm place.'
                : 'Sign in to pick up your cycle notes, meals and reflections on any device.'}
            </p>
            <ul className="mt-6 flex flex-col gap-2.5">
              {PROMISES.map((promise) => (
                <li key={promise} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/80">
                  <Check className="mt-0.5 size-4 shrink-0 text-sage-deep" />
                  {promise}
                </li>
              ))}
            </ul>
          </div>
          <figure className="flex items-center gap-5 rounded-[1.75rem] border border-border/60 bg-background/85 p-5">
            <Image
              src="/images/botanical.png"
              alt=""
              width={120}
              height={120}
              className="h-24 w-24 shrink-0 rounded-2xl object-cover"
            />
            <figcaption className="min-w-0">
              <p className="display text-xl leading-snug text-plum">{copy.asideTitle}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{copy.asideBody}</p>
            </figcaption>
          </figure>
        </aside>

        <section className="flex flex-col justify-center px-1 py-4 sm:px-4 lg:px-6">
          <div className="mx-auto w-full max-w-md">
            <div className="lg:hidden">
              <Brand href="/" />
            </div>
            <div className="mt-8 lg:mt-0">
              <p className="eyebrow">{copy.eyebrow}</p>
              <h1 className="display mt-2 text-4xl text-balance text-foreground sm:text-[2.75rem]">{copy.title}</h1>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-[0.95rem]">{copy.description}</p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-7 flex flex-col gap-4">
              {isSignUp && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="auth-name">Name</Label>
                  <Input
                    id="auth-name"
                    name="name"
                    autoComplete="name"
                    autoFocus
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={80}
                    placeholder="What should we call you?"
                    aria-invalid={fieldErrors.name ? true : undefined}
                    aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                    className="h-11 rounded-xl bg-card px-3.5 text-base"
                  />
                  {fieldErrors.name && (
                    <p id="auth-name-error" role="alert" className="text-xs text-destructive">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>
              )}

              {isSignUp && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="auth-invitation-code">Invitation code</Label>
                  <Input
                    id="auth-invitation-code"
                    name="invitationCode"
                    type="password"
                    autoComplete="off"
                    value={invitationCode}
                    onChange={(event) => setInvitationCode(event.target.value)}
                    maxLength={128}
                    placeholder="Enter the code from your invitation"
                    aria-invalid={fieldErrors.invitationCode ? true : undefined}
                    aria-describedby={fieldErrors.invitationCode ? 'auth-invitation-code-error' : undefined}
                    className="h-11 rounded-xl bg-card px-3.5 text-base"
                  />
                  {fieldErrors.invitationCode && (
                    <p id="auth-invitation-code-error" role="alert" className="text-xs text-destructive">
                      {fieldErrors.invitationCode}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="auth-email">Email</Label>
                <Input
                  id="auth-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoFocus={!isSignUp}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  aria-invalid={fieldErrors.email ? true : undefined}
                  aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                  className="h-11 rounded-xl bg-card px-3.5 text-base"
                />
                {fieldErrors.email && (
                  <p id="auth-email-error" role="alert" className="text-xs text-destructive">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="auth-password">Password</Label>
                <div className="relative">
                  <Input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={isSignUp ? 'At least 8 characters' : 'Your password'}
                    aria-invalid={fieldErrors.password ? true : undefined}
                    aria-describedby={cn(
                      isSignUp && 'auth-password-hint',
                      fieldErrors.password && 'auth-password-error',
                    ) || undefined}
                    className="h-11 rounded-xl bg-card px-3.5 pr-11 text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {isSignUp && (
                  <p id="auth-password-hint" className="text-xs text-muted-foreground">
                    Eight characters or more. A short phrase you&apos;ll remember works well.
                  </p>
                )}
                {fieldErrors.password && (
                  <p id="auth-password-error" role="alert" className="text-xs text-destructive">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {isSignUp && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="auth-confirm">Confirm password</Label>
                  <Input
                    id="auth-confirm"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Type it once more"
                    aria-invalid={fieldErrors.confirmPassword ? true : undefined}
                    aria-describedby={fieldErrors.confirmPassword ? 'auth-confirm-error' : undefined}
                    className="h-11 rounded-xl bg-card px-3.5 text-base"
                  />
                  {fieldErrors.confirmPassword && (
                    <p id="auth-confirm-error" role="alert" className="text-xs text-destructive">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              )}

              {formError && (
                <p role="alert" className="rounded-xl bg-terracotta-soft px-3.5 py-2.5 text-sm leading-relaxed text-terracotta-deep">
                  {formError}
                </p>
              )}

              <Button type="submit" size="lg" disabled={submitting} className="mt-1 h-12 w-full rounded-full text-base">
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" data-icon="inline-start" />
                    {isSignUp ? 'Creating your space…' : 'Signing in…'}
                  </>
                ) : (
                  copy.submit
                )}
              </Button>
            </form>

            <p className="mt-6 text-sm text-muted-foreground">
              {isSignUp ? 'Already have a LunaCare account? ' : 'New to LunaCare? '}
              <Link
                href={isSignUp ? '/sign-in' : '/sign-up'}
                className="font-medium text-plum underline decoration-plum/30 underline-offset-4 transition-colors hover:decoration-plum"
              >
                {isSignUp ? 'Sign in' : 'Create your account'}
              </Link>
            </p>

            <p className="mt-8 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <Lock className="mt-0.5 size-3.5 shrink-0" />
              LunaCare is a gentle wellness journal, not a medical device. Your records are visible only to you when
              signed in.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
