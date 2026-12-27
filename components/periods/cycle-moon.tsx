'use client'

import { useId } from 'react'
import { PHASE_META, type CycleInfo, type CyclePhaseKey } from '@/lib/health'
import { cn } from '@/lib/utils'

function MoonArt({ phase, active }: { phase: CyclePhaseKey; active: boolean }) {
  const rawId = useId().replace(/:/g, '')
  const maskId = `moon-mask-${rawId}`
  const gradId = `moon-grad-${rawId}`
  const size = active ? 64 : 54

  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true" className="shrink-0">
      <defs>
        <radialGradient id={gradId} cx="36%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#fffdf8" />
          <stop offset="55%" stopColor="#efe2d2" />
          <stop offset="100%" stopColor="#c9b9d2" />
        </radialGradient>
        {phase === 'follicular' && (
          <mask id={maskId}>
            <rect width="60" height="60" fill="white" />
            <circle cx="18" cy="30" r="24" fill="black" />
          </mask>
        )}
        {phase === 'luteal' && (
          <mask id={maskId}>
            <rect width="60" height="60" fill="white" />
            <circle cx="52" cy="30" r="24" fill="black" />
          </mask>
        )}
      </defs>

      {phase === 'menstrual' && (
        <>
          <circle cx="30" cy="30" r="23" fill="var(--plum)" opacity="0.92" />
          <circle cx="30" cy="30" r="23" fill="none" stroke="var(--lavender)" strokeOpacity="0.45" strokeDasharray="2 4" />
          <circle cx="23" cy="24" r="3" fill="var(--lavender)" opacity="0.25" />
        </>
      )}

      {phase === 'follicular' && (
        <>
          <circle cx="30" cy="30" r="23" fill="var(--plum)" opacity="0.85" />
          <circle cx="30" cy="30" r="23" fill={`url(#${gradId})`} mask={`url(#${maskId})`} />
        </>
      )}

      {phase === 'ovulation' && (
        <>
          <circle cx="30" cy="30" r="23" fill={`url(#${gradId})`} />
          <circle cx="24" cy="25" r="3.4" fill="var(--lavender)" opacity="0.35" />
          <circle cx="36" cy="35" r="4.4" fill="var(--lavender)" opacity="0.25" />
          <circle cx="35" cy="20" r="2" fill="var(--lavender)" opacity="0.3" />
        </>
      )}

      {phase === 'luteal' && (
        <>
          <circle cx="30" cy="30" r="23" fill="var(--plum)" opacity="0.85" />
          <circle cx="30" cy="30" r="23" fill={`url(#${gradId})`} mask={`url(#${maskId})`} />
          <circle cx="22" cy="26" r="3" fill="var(--lavender)" opacity="0.3" />
        </>
      )}
    </svg>
  )
}

export function CycleMoon({ cycle }: { cycle: CycleInfo }) {
  if (!cycle.hasData || !cycle.cycleDay) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <div className="flex items-center gap-2 opacity-70">
          {(['menstrual', 'follicular', 'ovulation', 'luteal'] as CyclePhaseKey[]).map((phase) => (
            <MoonArt key={phase} phase={phase} active={false} />
          ))}
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          Log a period and your lunar cycle map will appear here — an estimate of where you are in your rhythm.
        </p>
      </div>
    )
  }

  const len = cycle.avgCycleLength
  const dur = cycle.periodDuration
  const ovulationDay = Math.max(len - 14, 8)
  const ranges: { key: CyclePhaseKey; from: number; to: number }[] = [
    { key: 'menstrual', from: 1, to: dur },
    { key: 'follicular', from: dur + 1, to: Math.max(dur + 1, ovulationDay - 2) },
    { key: 'ovulation', from: Math.max(dur + 1, ovulationDay - 1), to: Math.min(len, ovulationDay + 1) },
    { key: 'luteal', from: Math.min(len, ovulationDay + 2), to: len },
  ]

  const markerDay = Math.min(cycle.cycleDay, len)
  const markerPercent = ((markerDay - 0.5) / len) * 100

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {ranges.map((range) => {
          const active = cycle.phase === range.key
          return (
            <div
              key={range.key}
              className={cn(
                'flex flex-col items-center gap-2 rounded-2xl border px-1.5 pb-3 pt-4 text-center transition-colors',
                active ? 'border-plum/25 bg-plum/[0.05]' : 'border-transparent',
              )}
            >
              <MoonArt phase={range.key} active={active} />
              <div>
                <p className="text-[0.7rem] font-medium leading-tight sm:text-xs">{PHASE_META[range.key].moon}</p>
                <p className="mt-0.5 text-[0.62rem] leading-tight text-muted-foreground">{PHASE_META[range.key].short}</p>
                <p className="mt-1 text-[0.62rem] tabular-nums text-muted-foreground">
                  Day {range.from}–{range.to}
                </p>
              </div>
              {active && (
                <span className="rounded-full bg-plum px-2 py-0.5 text-[0.58rem] font-medium text-primary-foreground">
                  {cycle.onPeriod ? 'On period' : `Today · day ${cycle.cycleDay}`}
                </span>
              )}
            </div>
          )
        })}
      </div>

      <div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
          {ranges.map((range) => (
            <div
              key={range.key}
              className="h-full opacity-85"
              style={{
                flexGrow: Math.max(1, range.to - range.from + 1),
                backgroundColor: PHASE_META[range.key].colour,
              }}
            />
          ))}
        </div>
        <div className="relative h-5" aria-hidden="true">
          <span
            className="absolute top-1 size-3.5 -translate-x-1/2 rounded-full border-2 border-card bg-plum shadow"
            style={{ left: `${Math.min(100, Math.max(0, markerPercent))}%` }}
          />
        </div>
        <div className="flex justify-between text-[0.65rem] text-muted-foreground">
          <span>Day 1</span>
          <span>Day {len}</span>
        </div>
      </div>

      <div className="rounded-2xl bg-beige/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground/75">An estimate, not a certainty.</span> These phases come from
        calendar maths using your {len}-day average and {dur}-day period. Ovulation cannot be confirmed through dates
        alone — especially when cycles are irregular.
        {cycle.overdue && cycle.daysDelayed ? (
          <>
            {' '}
            Your cycle is currently {cycle.daysDelayed} day{cycle.daysDelayed === 1 ? '' : 's'} longer than the estimate, so
            the phase shown is only a gentle guess.
          </>
        ) : null}
      </div>
    </div>
  )
}
