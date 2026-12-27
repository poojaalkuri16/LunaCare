'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { diffDays, monthLabel, monthMatrix, todayKey } from '@/lib/date'
import type { CycleInfo } from '@/lib/health'
import type { DailyLog, DateKey } from '@/lib/types'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

function hasLoggedSymptom(log?: DailyLog): boolean {
  if (!log?.symptoms) return false
  return Object.values(log.symptoms).some((value) => (value ?? 0) > 0)
}

export function CycleCalendar({ cycle, logs }: { cycle: CycleInfo; logs: Record<DateKey, DailyLog> }) {
  const today = todayKey()
  const todayDate = new Date()
  const [view, setView] = useState({ year: todayDate.getFullYear(), month: todayDate.getMonth() })
  const touchStartX = useRef<number | null>(null)

  const actual = useMemo(() => new Set(cycle.actualDays), [cycle.actualDays])
  const predicted = useMemo(() => new Set(cycle.predictedDays), [cycle.predictedDays])
  const weeks = useMemo(() => monthMatrix(view.year, view.month), [view])

  const overdueDays = useMemo(() => {
    const set = new Set<DateKey>()
    if (cycle.overdue && cycle.nextExpected) {
      const span = Math.min(cycle.daysDelayed ?? 0, 60)
      for (let i = 0; i < span; i++) {
        const date = new Date(`${cycle.nextExpected}T00:00:00`)
        date.setDate(date.getDate() + i)
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
        if (diffDays(key, today) <= 0) set.add(key)
      }
    }
    return set
  }, [cycle.overdue, cycle.nextExpected, cycle.daysDelayed, today])

  const stepMonth = (delta: number) => {
    setView((current) => {
      const next = new Date(current.year, current.month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  const goToday = () => {
    const now = new Date()
    setView({ year: now.getFullYear(), month: now.getMonth() })
  }

  return (
    <div
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null
      }}
      onTouchEnd={(event) => {
        const start = touchStartX.current
        const end = event.changedTouches[0]?.clientX
        touchStartX.current = null
        if (start === null || typeof end !== 'number') return
        const delta = end - start
        if (Math.abs(delta) > 54) stepMonth(delta < 0 ? 1 : -1)
      }}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <Button variant="outline" size="icon-sm" className="rounded-full bg-card" aria-label="Previous month" onClick={() => stepMonth(-1)}>
          <ChevronLeft />
        </Button>
        <div className="flex items-center gap-2">
          <h3 className="display text-xl sm:text-2xl" aria-live="polite">
            {monthLabel(view.year, view.month)}
          </h3>
          <Button variant="ghost" size="xs" className="rounded-full" onClick={goToday}>
            Today
          </Button>
        </div>
        <Button variant="outline" size="icon-sm" className="rounded-full bg-card" aria-label="Next month" onClick={() => stepMonth(1)}>
          <ChevronRight />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
        {WEEKDAYS.map((day, index) => (
          <span key={`${day}-${index}`} className="pb-1" aria-hidden="true">
            {day}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`Cycle calendar for ${monthLabel(view.year, view.month)}`}>
        {weeks.flat().map((cell, index) => {
          if (!cell.key || !cell.isCurrentMonth) {
            return <div key={`empty-${index}`} className="aspect-square rounded-xl" aria-hidden="true" />
          }
          const key = cell.key
          const isActual = actual.has(key)
          const isPredicted = predicted.has(key) && !isActual
          const isToday = key === today
          const isOverdue = overdueDays.has(key) && !isActual
          const hasSymptoms = hasLoggedSymptom(logs[key])
          const labelParts = [`${cell.day}`]
          if (isActual) labelParts.push('logged period day')
          if (isPredicted) labelParts.push('predicted period day')
          if (isOverdue) labelParts.push('later than estimated')
          if (isToday) labelParts.push('today')
          if (hasSymptoms) labelParts.push('symptoms logged')

          return (
            <div
              key={key}
              role="gridcell"
              aria-label={labelParts.join(', ')}
              className={cn(
                'relative flex aspect-square items-center justify-center rounded-xl text-sm tabular-nums transition-colors',
                isActual
                  ? 'bg-terracotta font-medium text-white'
                  : isPredicted
                    ? 'border border-dashed border-terracotta/60 bg-blush/50 text-terracotta-deep'
                    : isOverdue
                      ? 'bg-terracotta-soft/70 text-terracotta-deep'
                      : 'text-foreground/75',
                isToday && 'ring-2 ring-plum ring-offset-2 ring-offset-card',
              )}
            >
              <span className="relative z-10">{cell.day}</span>
              {hasSymptoms && (
                <span
                  className={cn(
                    'absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full',
                    isActual ? 'bg-white' : 'bg-lavender',
                  )}
                />
              )}
            </div>
          )
        })}
      </div>

      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded bg-terracotta" /> Logged period day
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded border border-dashed border-terracotta/70 bg-blush/50" /> Predicted period day
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded bg-terracotta-soft" /> Later than estimate
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded ring-2 ring-plum" /> Today
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-lavender" /> Symptoms logged
        </span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Swipe left or right to change months.</p>
    </div>
  )
}
