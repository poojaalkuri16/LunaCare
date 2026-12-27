'use client'

import type { LucideIcon } from 'lucide-react'
import { ChevronLeft, ChevronRight, MoonStar } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { addDaysKey, formatMedium, relativeDayLabel, todayKey } from '@/lib/date'
import type { DateKey } from '@/lib/types'
import { cn } from '@/lib/utils'

export function Brand({ href = '/', small = false }: { href?: string; small?: boolean }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5" aria-label="LunaCare home">
      <span
        className={cn(
          'grid place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm transition-transform duration-500 group-hover:-rotate-12',
          small ? 'size-8' : 'size-10',
        )}
      >
        <MoonStar className={small ? 'size-4' : 'size-5'} />
      </span>
      <span className={cn('display tracking-tight text-foreground', small ? 'text-xl' : 'text-2xl')}>LunaCare</span>
    </Link>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="display mt-1.5 text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-[0.95rem]">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}

const RING_TONES = {
  sage: 'var(--sage)',
  terracotta: 'var(--terracotta)',
  plum: 'var(--plum)',
  lavender: 'var(--lavender)',
} as const

export function ScoreRing({
  value,
  max = 100,
  size = 160,
  stroke = 12,
  tone = 'sage',
  ariaLabel,
  children,
}: {
  value: number
  max?: number
  size?: number
  stroke?: number
  tone?: keyof typeof RING_TONES
  ariaLabel?: string
  children?: ReactNode
}) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(max, value))
  const dash = (clamped / max) * circumference
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        role="img"
        aria-label={ariaLabel ?? `${Math.round(value)} out of ${max}`}
      >
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--beige)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={RING_TONES[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${Math.max(0, circumference - dash)}`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

export function Meter({
  label,
  value,
  max,
  valueLabel,
  tone = 'sage',
  className,
}: {
  label: string
  value: number
  max: number
  valueLabel?: string
  tone?: 'sage' | 'terracotta' | 'plum' | 'lavender' | 'warm'
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(0.0001, max)) * 100))
  const barColor =
    tone === 'terracotta'
      ? 'var(--terracotta)'
      : tone === 'plum'
        ? 'var(--plum)'
        : tone === 'lavender'
          ? 'var(--lavender)'
          : tone === 'warm'
            ? 'var(--warm-grey)'
            : 'var(--sage)'
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-foreground">{label}</span>
        <span className="text-xs tabular-nums text-muted-foreground">{valueLabel ?? `${Math.round(pct)}%`}</span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-label={label}
      >
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${pct}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-card text-muted-foreground shadow-sm">
        <Icon className="size-5" />
      </span>
      <div>
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  )
}

export function SoftNote({
  tone = 'sage',
  icon: Icon,
  title,
  children,
  className,
}: {
  tone?: 'sage' | 'terracotta' | 'lavender' | 'plum'
  icon?: LucideIcon
  title?: string
  children?: ReactNode
  className?: string
}) {
  const toneClass =
    tone === 'terracotta'
      ? 'border-terracotta/25 bg-terracotta-soft/60 text-terracotta-deep'
      : tone === 'lavender'
        ? 'border-lavender/40 bg-lavender-soft/70 text-plum'
        : tone === 'plum'
          ? 'border-plum/15 bg-plum/5 text-plum'
          : 'border-sage/25 bg-sage-soft/70 text-sage-deep'
  return (
    <div className={cn('flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm leading-relaxed', toneClass, className)}>
      {Icon && <Icon className="mt-0.5 size-4 shrink-0" />}
      <div className="min-w-0">
        {title && <p className="font-medium text-foreground">{title}</p>}
        <div className={cn(title && 'mt-0.5', 'text-foreground/80')}>{children}</div>
      </div>
    </div>
  )
}

export function DateStepper({
  date,
  onChange,
  max = todayKey(),
  label,
  className,
}: {
  date: DateKey
  onChange: (next: DateKey) => void
  max?: DateKey
  label?: string
  className?: string
}) {
  const canGoNext = date < max
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Previous day"
        onClick={() => onChange(addDaysKey(date, -1))}
        className="rounded-full"
      >
        <ChevronLeft />
      </Button>
      <div className="min-w-0 px-1 text-center">
        {label && <p className="text-[0.65rem] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>}
        <p className="truncate text-sm font-medium">
          <span className="sm:hidden">{relativeDayLabel(date, max) === 'Today' ? `Today · ${formatMedium(date)}` : formatMedium(date)}</span>
          <span className="hidden sm:inline">
            {formatMedium(date)} <span className="text-muted-foreground">· {relativeDayLabel(date, max)}</span>
          </span>
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Next day"
        onClick={() => canGoNext && onChange(addDaysKey(date, 1))}
        disabled={!canGoNext}
        className="rounded-full"
      >
        <ChevronRight />
      </Button>
      {date !== max && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange(max)} className="ml-1">
          Today
        </Button>
      )}
    </div>
  )
}

export function Chip({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'sage' | 'terracotta' | 'lavender' | 'plum'
  className?: string
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-muted text-muted-foreground',
    sage: 'bg-sage-soft text-sage-deep',
    terracotta: 'bg-terracotta-soft text-terracotta-deep',
    lavender: 'bg-lavender-soft text-plum',
    plum: 'bg-plum text-primary-foreground',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.7rem] font-medium tracking-wide',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function LinkButton({
  href,
  children,
  variant = 'default',
  size = 'default',
  className,
}: {
  href: string
  children: ReactNode
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'link' | 'destructive'
  size?: 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-sm' | 'icon-xs' | 'icon-lg'
  className?: string
}) {
  return (
    <Link href={href} className={buttonVariants({ variant, size, className })}>
      {children}
    </Link>
  )
}

export function SectionTitle({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="display text-xl text-foreground sm:text-2xl">{title}</h2>
        {description && <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
