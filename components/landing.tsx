'use client'

import {
  ArrowRight,
  ArrowUpRight,
  BookHeart,
  CalendarDays,
  Check,
  ChevronDown,
  Droplets,
  FileText,
  Flower2,
  HeartPulse,
  Leaf,
  Lock,
  MoonStar,
  Salad,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useId, useRef } from 'react'
import { Brand, ScoreRing } from '@/components/common'
import { buttonVariants } from '@/components/ui/button'
import { SAFETY_REMINDERS } from '@/lib/health'
import { cn } from '@/lib/utils'

const PHASES = [
  { key: 'menstrual', label: 'Menstrual', days: 4, colour: 'var(--terracotta)' },
  { key: 'follicular', label: 'Follicular', days: 10, colour: 'var(--sage)' },
  { key: 'ovulation', label: 'Ovulation window', days: 3, colour: 'var(--lavender)' },
  { key: 'luteal', label: 'Luteal', days: 13, colour: 'var(--plum)' },
]

export interface LandingPreview {
  cycleDay: number | null
  cycleSummary: string
  wellnessScore: number | null
  wellnessIsExample: boolean
  wellnessRating: string
  wellnessNote: string
  proteinPercent: number | null
  fibrePercent: number | null
  nutritionIsExample: boolean
}

function MoonGlyph({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 64 64" className={cn('size-16 shrink-0', className)} aria-hidden="true">
      <defs>
        <radialGradient id={`moon-${id}`} cx="34%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#fffdf8" />
          <stop offset="58%" stopColor="#eadfd4" />
          <stop offset="100%" stopColor="#b9acca" />
        </radialGradient>
        <mask id={`mask-${id}`}>
          <rect width="64" height="64" fill="white" />
          <circle cx="46" cy="24" r="21" fill="black" />
        </mask>
      </defs>
      <circle cx="32" cy="32" r="25" fill="rgba(89,68,91,0.14)" />
      <circle cx="32" cy="32" r="25" fill={`url(#moon-${id})`} mask={`url(#mask-${id})`} />
    </svg>
  )
}

function HeroScene({ preview }: { preview: LandingPreview }) {
  return (
    <div className="relative z-10 mx-auto w-full max-w-md lg:mx-0 lg:ml-auto lg:max-w-[26.5rem]">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 hidden w-56 rotate-6 opacity-90 mix-blend-multiply lg:block">
        <Image src="/images/botanical.png" alt="" width={420} height={420} className="h-auto w-full object-contain" priority />
      </div>

      <div className="hero-scene-card relative overflow-hidden rounded-[1.9rem] border border-white/70 bg-card/92 p-5 shadow-[0_30px_70px_-34px_rgba(89,68,91,0.5)] backdrop-blur sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">Today&apos;s rhythm</p>
            <p className="display mt-1 text-4xl leading-none">
              {preview.cycleDay === null ? 'Cycle day —' : `Cycle day ${preview.cycleDay}`}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{preview.cycleSummary}</p>
          </div>
          <MoonGlyph />
        </div>
        <div className="mt-5 flex gap-1" aria-hidden="true">
          {PHASES.map((phase) =>
            Array.from({ length: phase.days }).map((_, index) => (
              <span
                key={`${phase.key}-${index}`}
                className="h-1.5 flex-1 rounded-full"
                style={{
                  backgroundColor: phase.colour,
                  opacity: phase.key === 'luteal' && index > 5 ? 0.3 : 0.85,
                }}
              />
            )),
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[0.7rem] text-muted-foreground">
          {PHASES.map((phase) => (
            <span key={phase.key} className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full" style={{ backgroundColor: phase.colour }} />
              {phase.label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="hero-scene-card rounded-[1.6rem] border border-white/70 bg-card/90 p-4 shadow-[0_24px_50px_-32px_rgba(52,58,53,0.45)] backdrop-blur">
          <p className="text-xs font-medium text-muted-foreground">
            Daily wellness{preview.wellnessIsExample ? ' · example' : ''}
          </p>
          <div className="mt-2 flex items-center gap-3">
            <ScoreRing
              value={preview.wellnessScore ?? 0}
              size={78}
              stroke={8}
              tone={(preview.wellnessScore ?? 0) >= 75 ? 'sage' : (preview.wellnessScore ?? 0) >= 50 ? 'terracotta' : 'lavender'}
              ariaLabel={
                preview.wellnessScore === null
                  ? 'Daily wellness score not yet available'
                  : `Daily wellness score ${preview.wellnessScore} out of 100`
              }
            >
              <span className="display text-xl leading-none">{preview.wellnessScore ?? '—'}</span>
            </ScoreRing>
            <div className="min-w-0">
              <p className="text-sm font-medium leading-tight">{preview.wellnessRating}</p>
              <p className="mt-1 text-[0.7rem] leading-relaxed text-muted-foreground">{preview.wellnessNote}</p>
            </div>
          </div>
        </div>
        <div className="hero-scene-card flex flex-col justify-between rounded-[1.6rem] border border-white/70 bg-card/90 p-4 shadow-[0_24px_50px_-32px_rgba(52,58,53,0.45)] backdrop-blur">
          <p className="text-xs font-medium text-muted-foreground">
            Today&apos;s plate{preview.nutritionIsExample ? ' · example' : ''}
          </p>
          <div className="mt-2 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm">Protein</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {preview.proteinPercent === null ? '—' : `${preview.proteinPercent}%`}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-sage" style={{ width: `${preview.proteinPercent ?? 0}%` }} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm">Fibre</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {preview.fibrePercent === null ? '—' : `${preview.fibrePercent}%`}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-terracotta" style={{ width: `${preview.fibrePercent ?? 0}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="hero-scene-card mt-3 flex items-center gap-3 rounded-[1.6rem] border border-white/70 bg-plum/95 px-5 py-4 text-primary-foreground shadow-[0_24px_50px_-30px_rgba(89,68,91,0.65)]">
        <Flower2 className="size-5 shrink-0 text-blush" />
        <p className="display text-lg italic leading-snug">&ldquo;Your body deserves patience, not punishment.&rdquo;</p>
      </div>
    </div>
  )
}

function Hero({ preview }: { preview: LandingPreview }) {
  const heroRef = useRef<HTMLElement>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const pointerRef = useRef({ x: -1000, y: -1000 })
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    const hero = heroRef.current
    const veil = veilRef.current
    if (!hero || !veil) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const update = () => {
      rafRef.current = null
      const rect = hero.getBoundingClientRect()
      const progress = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height * 0.72)))
      const pointer = pointerRef.current
      veil.style.setProperty('--spot-x', `${pointer.x}px`)
      veil.style.setProperty('--spot-y', `${pointer.y}px`)
      veil.style.setProperty('--spot-r', pointer.x < 0 ? '0px' : '260px')
      veil.style.setProperty('--lift', `${progress * rect.height}px`)
      veil.style.setProperty('--fade', `${Math.max(0, 1 - progress * 1.08)}`)
    }
    const schedule = () => {
      if (rafRef.current === null) rafRef.current = window.requestAnimationFrame(update)
    }
    const onPointerMove = (event: PointerEvent) => {
      const rect = hero.getBoundingClientRect()
      pointerRef.current = { x: event.clientX - rect.left, y: event.clientY - rect.top }
      schedule()
    }
    const onPointerLeave = () => {
      pointerRef.current = { x: -1000, y: -1000 }
      schedule()
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    hero.addEventListener('pointerleave', onPointerLeave)
    update()

    // On touch devices the veil lifts on its own after a short, calm introduction.
    let autoReveal: number | undefined
    if (window.matchMedia('(pointer: coarse)').matches) {
      autoReveal = window.setTimeout(() => {
        veil.dataset.auto = 'true'
      }, 2400)
    }

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      hero.removeEventListener('pointerleave', onPointerLeave)
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
      window.clearTimeout(autoReveal)
    }
  }, [])

  return (
    <section ref={heroRef} className="relative isolate flex min-h-[100svh] flex-col overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[linear-gradient(160deg,#fcf8f2_0%,#f8eee7_36%,#f4e6e0_64%,#ede8f1_100%)]" />
        <Image
          src="/images/hero-wash.png"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-75 mix-blend-multiply"
        />
        <div className="hero-grain absolute inset-0 opacity-50" />
        <div className="absolute -left-28 top-1/3 size-[28rem] rounded-full bg-terracotta/20 blur-3xl" />
        <div className="absolute right-[6%] top-[8%] size-[24rem] rounded-full bg-sage/20 blur-3xl" />
        <div className="absolute -bottom-24 left-[32%] size-[26rem] rounded-full bg-lavender/30 blur-3xl" />
      </div>

      <header className="relative z-30 mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
        <Brand href="/" />
        <nav aria-label="Landing" className="hidden items-center gap-8 text-sm text-foreground/75 sm:flex">
          <a href="#explore" className="link-underline">
            Explore LunaCare
          </a>
          <a href="#safety" className="link-underline">
            Health &amp; safety
          </a>
          <a href="#privacy" className="link-underline">
            Privacy
          </a>
        </nav>
        <Link href="/home" className={buttonVariants({ size: 'lg', className: 'rounded-full px-5' })}>
          Enter
          <ArrowRight data-icon="inline-end" />
        </Link>
      </header>

      <div className="relative mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-[1.04fr_0.96fr] lg:gap-10 lg:px-12 lg:pb-20 lg:pt-4">
        <div className="animate-fade-up relative z-30 max-w-2xl">
          <p className="eyebrow">A private wellness space for PCOS</p>
          <h1 className="display mt-4 text-[2.7rem] leading-[1.02] sm:text-6xl lg:text-[4.3rem] xl:text-[4.9rem]">
            {"Your body isn't a mystery."}
            <span className="mt-1 block italic text-plum">{"Let's understand its rhythm."}</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-foreground/75 sm:text-lg">
            A gentle space to understand your cycles, nourish your body and notice the little things that make you feel
            better.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/sign-up"
              className={buttonVariants({ size: 'lg', className: 'h-12 rounded-full px-7 text-base shadow-[0_18px_35px_-18px_rgba(89,68,91,0.8)]' })}
            >
              Create my wellness space
              <ArrowRight data-icon="inline-end" />
            </Link>
            <a
              href="#explore"
              className={buttonVariants({
                variant: 'outline',
                size: 'lg',
                className: 'h-12 rounded-full border-foreground/15 bg-card/60 px-7 text-base backdrop-blur',
              })}
            >
              Explore LunaCare
            </a>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link href="/sign-in" className="link-underline font-medium text-plum">
              Sign in
            </Link>
          </p>
          <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="size-3.5" />
            Your health. Your pace. Your private space.
          </p>
        </div>

        <HeroScene preview={preview} />
      </div>

      <div className="relative z-30 mx-auto -mt-8 mb-6 flex w-full max-w-7xl items-center justify-center gap-2 px-5 pb-4 text-xs text-foreground/55 sm:px-8 lg:mb-8 lg:px-12">
        <ChevronDown className="size-4 animate-bounce" />
        <span className="hidden sm:inline">Move your cursor to clear the veil, or scroll to lift it</span>
        <span className="sm:hidden">Scroll to gently lift the veil</span>
      </div>

      <div ref={veilRef} aria-hidden="true" className="hero-veil" />
      <noscript>
        <style>{`.hero-veil{display:none}`}</style>
      </noscript>
    </section>
  )
}

const FEATURES = [
  {
    href: '/periods',
    icon: CalendarDays,
    title: 'Cycles, gently decoded',
    copy: 'Log periods, see your cycle day, predictions, delays and a lunar view of each estimated phase — without alarm bells.',
  },
  {
    href: '/food',
    icon: Salad,
    title: 'Indian-food friendly nutrition',
    copy: 'A meal diary with honest ratings, a library of everyday dishes and a “what should I eat today?” helper.',
  },
  {
    href: '/patterns',
    icon: Sparkles,
    title: 'Patterns, not verdicts',
    copy: 'Notice how dairy, sugar, fibre, sleep, stress and movement move alongside your symptoms. Observations only.',
  },
  {
    href: '/lifestyle',
    icon: HeartPulse,
    title: 'Habits that forgive',
    copy: 'Gentle daily habits, hydration, sleep, movement, a private journal and a garden that grows with your care.',
  },
  {
    href: '/report',
    icon: FileText,
    title: 'Ready for your doctor',
    copy: 'A clear health report with your cycle history, symptoms, nutrition, lifestyle and questions — export as PDF.',
  },
  {
    href: '/insights',
    icon: BookHeart,
    title: 'Learn and reflect',
    copy: 'Weekly wellness reports, progress trends and calm, evidence-aligned reading on PCOS, insulin resistance and more.',
  },
]

function ExploreSection() {
  return (
    <section id="explore" className="relative mx-auto w-full max-w-7xl scroll-mt-6 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
      <div className="max-w-3xl">
        <p className="eyebrow">Explore LunaCare</p>
        <h2 className="display mt-3 text-4xl sm:text-5xl lg:text-[3.4rem]">
          A gentler way to understand your body.
        </h2>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Not another fitness tracker. LunaCare is a premium wellness journal for living with PCOS — part menstrual
          companion, part Indian nutrition diary, entirely private.
        </p>
      </div>

      <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <article className="relative overflow-hidden rounded-[2rem] border border-terracotta/20 bg-terracotta-soft/70 p-7 md:col-span-2 lg:p-9">
          <div className="relative z-10 max-w-md">
            <span className="inline-flex items-center gap-2 rounded-full bg-card/80 px-3 py-1 text-xs font-medium text-terracotta-deep">
              <MoonStar className="size-3.5" /> Your rhythm
            </span>
            <h3 className="display mt-4 text-3xl sm:text-4xl">Notice the little things that make you feel better.</h3>
            <p className="mt-3 text-sm leading-relaxed text-foreground/75 sm:text-base">
              A daily wellness score, your cycle at a glance, today&apos;s plate and how you actually feel — gathered into
              one calm, quiet space.
            </p>
            <Link href="/sign-up" className="link-underline mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-plum">
              See your daily space <ArrowUpRight className="size-4" />
            </Link>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-10 -right-8 w-56 opacity-80 mix-blend-multiply sm:w-72">
            <Image src="/images/botanical.png" alt="" width={420} height={420} className="h-auto w-full object-contain" />
          </div>
        </article>

        {FEATURES.slice(0, 2).map((feature) => (
          <FeatureCard key={feature.href} {...feature} />
        ))}
        {FEATURES.slice(2).map((feature) => (
          <FeatureCard key={feature.href} {...feature} />
        ))}
      </div>
    </section>
  )
}

function FeatureCard({
  href,
  icon: Icon,
  title,
  copy,
}: {
  href: string
  icon: typeof Leaf
  title: string
  copy: string
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col justify-between gap-6 rounded-[2rem] border border-border/80 bg-card p-6 transition-all duration-500 hover:-translate-y-1 hover:border-plum/20 hover:shadow-[0_28px_50px_-34px_rgba(89,68,91,0.5)] sm:p-7"
    >
      <div>
        <span className="grid size-11 place-items-center rounded-2xl bg-beige text-plum transition-colors duration-500 group-hover:bg-plum group-hover:text-primary-foreground">
          <Icon className="size-5" />
        </span>
        <h3 className="display mt-4 text-2xl">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy}</p>
      </div>
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-plum">
        Open section <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </Link>
  )
}

function SafetySection() {
  return (
    <section id="safety" className="scroll-mt-6 bg-plum text-primary-foreground">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-12 lg:py-24">
        <div>
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-blush">Health &amp; safety</p>
          <h2 className="display mt-3 text-4xl sm:text-5xl">Care first. Always.</h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-primary-foreground/75 sm:text-base">
            LunaCare is a notebook for your observations — it does not diagnose, prescribe or replace your doctor. Here are
            the reminders we fold into every screen.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary-foreground/10 px-4 py-2 text-xs text-primary-foreground/85">
            <ShieldCheck className="size-4" /> PCOS cannot be cured through diet
          </div>
        </div>
        <ul className="flex flex-col gap-3">
          {SAFETY_REMINDERS.map((reminder) => (
            <li key={reminder} className="flex items-start gap-3 rounded-2xl bg-primary-foreground/[0.07] px-4 py-3.5 text-sm leading-relaxed">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-blush/90 text-plum">
                <Check className="size-3" />
              </span>
              {reminder}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function PrivacySection() {
  return (
    <section id="privacy" className="mx-auto w-full max-w-7xl scroll-mt-6 px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[2rem] border border-border/80 bg-card p-7 sm:p-10">
          <span className="grid size-11 place-items-center rounded-2xl bg-sage-soft text-sage-deep">
            <Lock className="size-5" />
          </span>
          <h2 className="display mt-5 text-3xl sm:text-4xl">Private by design.</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Your records live in your own LunaCare account — stored in a private, access-controlled database and sent
            over an encrypted connection. Only you can open them after signing in.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            There are no ads and no analytics on your health data. Sign in on another device and everything is waiting
            for you, and you can export a JSON backup or delete everything from Settings at any time.
          </p>
        </div>
        <div className="flex flex-col justify-between gap-6 rounded-[2rem] border border-sage/25 bg-sage-soft/60 p-7 sm:p-10">
          <div>
            <span className="grid size-11 place-items-center rounded-2xl bg-card text-sage-deep">
              <Droplets className="size-5" />
            </span>
            <h2 className="display mt-5 text-3xl sm:text-4xl">Your pace counts.</h2>
            <p className="mt-3 text-sm leading-relaxed text-foreground/75 sm:text-base">
              Missing a habit is not a failure. Rest days are part of the rhythm. LunaCare celebrates gentle consistency,
              never punishment.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/sign-up" className={buttonVariants({ size: 'lg', className: 'h-12 rounded-full px-6 text-base' })}>
              Create my private space <ArrowRight data-icon="inline-end" />
            </Link>
            <Link
              href="/insights"
              className={buttonVariants({ variant: 'outline', size: 'lg', className: 'h-12 rounded-full bg-card/70 px-6 text-base' })}
            >
              Read the health library
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-border/70 bg-card/50">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-10 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-12">
        <div className="max-w-md">
          <Brand href="/" />
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            A personal PCOS wellness companion for understanding your cycles, nourishing your body and embracing your
            rhythm.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <Link href="/sign-in" className="link-underline hover:text-foreground">Sign in</Link>
          <Link href="/home" className="link-underline hover:text-foreground">Dashboard</Link>
          <Link href="/food" className="link-underline hover:text-foreground">Nutrition</Link>
          <Link href="/periods" className="link-underline hover:text-foreground">Cycles</Link>
          <Link href="/insights" className="link-underline hover:text-foreground">Learn</Link>
          <Link href="/settings" className="link-underline hover:text-foreground">Settings</Link>
        </nav>
      </div>
      <div className="mx-auto w-full max-w-7xl px-5 pb-8 text-xs text-muted-foreground sm:px-8 lg:px-12">
        LunaCare supports self-awareness and doctor conversations. It does not provide medical diagnosis or treatment.
      </div>
    </footer>
  )
}

export function LandingPage({ preview }: { preview: LandingPreview }) {
  return (
    <main className="relative min-h-screen overflow-x-hidden bg-background">
      <Hero preview={preview} />
      <ExploreSection />
      <SafetySection />
      <PrivacySection />
      <Footer />
    </main>
  )
}
