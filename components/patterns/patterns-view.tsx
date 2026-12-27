'use client'

import { Info, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ComparisonChart } from '@/components/charts'
import { Chip, EmptyState, PageHeader, SoftNote } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatShort, lastNDays, sleepDurationMinutes, todayKey, weekdayShort } from '@/lib/date'
import { getPatterns, getSymptomTotal, hasSymptomData, PATTERN_WINDOWS } from '@/lib/health'
import { mealsForDate, sumNutrition } from '@/lib/nutrition'
import { useLuna } from '@/lib/store'
import { cn } from '@/lib/utils'

type GroupKey = 'all' | 'food' | 'lifestyle' | 'cycle'

const GROUP_FILTERS: { key: GroupKey; label: string; ids?: string[] }[] = [
  { key: 'all', label: 'All patterns' },
  { key: 'food', label: 'Food & symptoms', ids: ['dairy-acne', 'sugar-energy', 'fibre-bloating', 'protein-hunger'] },
  { key: 'lifestyle', label: 'Lifestyle & symptoms', ids: ['sleep-fatigue', 'stress-cravings', 'exercise-energy'] },
  { key: 'cycle', label: 'Cycle & symptoms', ids: ['phase-acne'] },
]

export function PatternsView() {
  const { data } = useLuna()
  const today = todayKey()
  const [windowDays, setWindowDays] = useState<number>(30)
  const [group, setGroup] = useState<GroupKey>('all')

  const patterns = useMemo(() => getPatterns(data, windowDays, today), [data, windowDays, today])
  const visible = patterns.filter((pattern) => {
    const filter = GROUP_FILTERS.find((item) => item.key === group)
    return !filter?.ids || filter.ids.includes(pattern.id)
  })

  const days = useMemo(() => lastNDays(windowDays, today), [windowDays, today])
  const daysWithMeals = days.filter((day) => mealsForDate(data, day).length > 0).length
  const daysWithSymptoms = days.filter((day) => hasSymptomData(data.logs[day])).length
  const enoughCount = patterns.filter((pattern) => pattern.enough).length

  const timelineDays = [...days.slice(-14)].reverse()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="My Body Patterns"
        title="Patterns, not verdicts."
        description="Gentle observations from your own food, symptom and lifestyle logs. Patterns only appear once you have logged enough days — and they are never a diagnosis."
      />

      <SoftNote tone="lavender" icon={Info}>
        These observations compare your own daily averages. They can suggest what is worth noticing, but they do not
        prove cause and effect and are not medical diagnoses. Share anything meaningful with your doctor.
      </SoftNote>

      <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-medium">Time window</p>
              <p className="text-xs text-muted-foreground">
                Looking at the last {windowDays} days · {daysWithMeals} days with meals · {daysWithSymptoms} days with symptoms
                logged · {enoughCount} of {patterns.length} patterns have enough data
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Date window">
              {PATTERN_WINDOWS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={windowDays === option}
                  onClick={() => setWindowDays(option)}
                  className={cn(
                    'rounded-full border px-4 py-1.5 text-sm font-medium transition-colors',
                    windowDays === option
                      ? 'border-plum bg-plum text-primary-foreground'
                      : 'border-border bg-card text-foreground/70 hover:bg-muted',
                  )}
                >
                  {option} days
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pattern category filter">
            {GROUP_FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={group === item.key}
                onClick={() => setGroup(item.key)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                  group === item.key
                    ? 'border-sage bg-sage text-white'
                    : 'border-border bg-card text-foreground/70 hover:bg-muted',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        {visible.map((pattern) => (
          <Card key={pattern.id} className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">
                    {pattern.factorLabel} &amp; {pattern.symptomLabel.toLowerCase()}
                  </p>
                  <CardTitle className="display mt-1 text-2xl font-medium">{pattern.title}</CardTitle>
                </div>
                {pattern.enough ? (
                  pattern.direction === 'similar' ? (
                    <Chip tone="neutral">No clear difference</Chip>
                  ) : (
                    <Chip tone="lavender">
                      <Sparkles className="size-3" /> Pattern noticed
                    </Chip>
                  )
                ) : (
                  <Chip tone="neutral">Needs more days</Chip>
                )}
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{pattern.description}</p>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {pattern.enough ? (
                <>
                  <ComparisonChart groups={pattern.groups} />
                  <SoftNote tone="lavender" icon={Sparkles}>
                    {pattern.observation}
                  </SoftNote>
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {pattern.groups.map((item) => (
                      <span key={item.label} className="rounded-full bg-beige px-2.5 py-1">
                        {item.label}: {item.avg}/5 across {item.count} day{item.count === 1 ? '' : 's'}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {pattern.groups.map((item) => (
                      <div key={item.label} className="rounded-2xl bg-beige/55 p-3.5">
                        <p className="text-xs text-muted-foreground">{item.label}</p>
                        <p className="display mt-1 text-2xl">
                          {item.count}
                          <span className="ml-1 text-sm font-normal text-muted-foreground">
                            / {pattern.minPerGroup} days needed
                          </span>
                        </p>
                        {item.count > 0 && (
                          <p className="mt-0.5 text-xs text-muted-foreground">Current average {item.avg}/5</p>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="rounded-2xl border border-dashed border-border px-4 py-3 text-sm leading-relaxed text-muted-foreground">
                    {pattern.observation}
                  </p>
                </>
              )}
              <p className="text-xs leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground/70">Gentle idea: </span>
                {pattern.tip}
              </p>
              <p className="text-[0.7rem] text-muted-foreground">
                Based on {pattern.n} shared observation day{pattern.n === 1 ? '' : 's'} · at least {pattern.minPerGroup} days
                per group are needed before a pattern is shown.
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Timeline */}
      <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
        <CardHeader>
          <p className="eyebrow">Timeline view</p>
          <CardTitle className="display text-2xl font-medium">The last 14 days, side by side</CardTitle>
          <p className="text-sm text-muted-foreground">
            Food and lifestyle markers next to each day&apos;s total symptom severity — so you can see the story yourself.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-terracotta" /> Dairy</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-plum" /> 30g+ added sugar</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-sage" /> Fibre 20g+</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-lavender" /> Protein target met</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-sage-deep" /> Moved</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-warm-grey" /> 7h+ sleep</span>
          </div>

          {daysWithSymptoms === 0 && daysWithMeals === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="Your timeline will grow here"
              description="Log meals, symptoms or lifestyle each day. As your days fill in, the timeline shows them side by side."
            />
          ) : (
            <ul className="flex flex-col divide-y divide-border/60">
              {timelineDays.map((day) => {
                const meals = mealsForDate(data, day)
                const totals = sumNutrition(meals)
                const log = data.logs[day]
                const logged = hasSymptomData(log)
                const total = getSymptomTotal(log)
                const markers: { label: string; className: string }[] = []
                if (meals.some((meal) => meal.tags?.includes('dairy'))) markers.push({ label: 'Dairy', className: 'bg-terracotta' })
                if (meals.length > 0 && totals.sugar >= 30) markers.push({ label: '30g+ sugar', className: 'bg-plum' })
                if (meals.length > 0 && totals.fibre >= 20) markers.push({ label: 'Fibre 20g+', className: 'bg-sage' })
                if (meals.length > 0 && totals.protein >= data.profile.proteinTarget * 0.85) markers.push({ label: 'Protein met', className: 'bg-lavender' })
                if ((log?.activities?.length ?? 0) > 0) markers.push({ label: 'Moved', className: 'bg-sage-deep' })
                if (log?.sleep && sleepDurationMinutes(log.sleep.bedtime, log.sleep.wakeTime) >= 7 * 60) markers.push({ label: '7h+ sleep', className: 'bg-warm-grey' })

                return (
                  <li key={day} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="flex items-center gap-3 sm:w-40 sm:shrink-0">
                      <span className="display w-16 text-lg">{formatShort(day)}</span>
                      <span className="text-xs text-muted-foreground">{weekdayShort(day)}</span>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1.5">
                      {markers.length === 0 ? (
                        <span className="text-xs text-muted-foreground">No food or lifestyle markers</span>
                      ) : (
                        markers.map((marker) => (
                          <span key={marker.label} className="inline-flex items-center gap-1.5 text-xs text-foreground/75">
                            <span className={cn('size-2 rounded-full', marker.className)} />
                            {marker.label}
                          </span>
                        ))
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs sm:w-40 sm:justify-end">
                      {logged ? (
                        <>
                          <span className="text-muted-foreground">Symptoms</span>
                          <span className="inline-flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((step) => (
                              <span
                                key={step}
                                className={cn('h-1.5 w-3 rounded-full', total >= step * 2 ? 'bg-terracotta' : 'bg-muted')}
                              />
                            ))}
                          </span>
                          <span className="w-6 text-right tabular-nums font-medium">{total}</span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Not logged</span>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Markers use the same day&apos;s meals and lifestyle logs. Severity totals add your 0–5 symptom ratings for the day
            (each bar = 2 points) and are only shown for days you rated.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-beige/60 px-4 py-3">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Want more meaningful patterns? Log meals and symptoms on the same days — even a few days a week adds up.
        </p>
        <Button variant="outline" size="sm" className="rounded-full bg-card" onClick={() => setWindowDays(90)}>
          Look at 90 days
        </Button>
      </div>
    </div>
  )
}
