'use client'

import { Activity, Check, Info, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BarSeries, TrendChart } from '@/components/charts'
import { Chip, DateStepper, EmptyState, PageHeader, SoftNote } from '@/components/common'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { addDaysKey, formatShort, lastNDays, todayKey, weekdayNarrow } from '@/lib/date'
import {
  getLoggedSymptoms,
  getSymptomAverages,
  getSymptomTotal,
  hasSymptomData,
  SEVERITY_WORDS,
  SYMPTOMS,
} from '@/lib/health'
import { useLuna } from '@/lib/store'
import type { DateKey, SymptomKey } from '@/lib/types'
import { cn } from '@/lib/utils'

const GROUPS: ('Skin & hair' | 'Energy & mood' | 'Cycle & body')[] = ['Skin & hair', 'Energy & mood', 'Cycle & body']

const SYMPTOM_ITEMS = Object.fromEntries(SYMPTOMS.map((symptom) => [symptom.key, symptom.label]))

const SHORT_SYMPTOM_LABELS: Record<SymptomKey, string> = {
  acne: 'Acne',
  hairFall: 'Hair',
  facialHair: 'Facial',
  bodyHair: 'Body',
  bloating: 'Bloat',
  fatigue: 'Fatigue',
  sugarCravings: 'Sugar',
  moodChanges: 'Mood',
  headaches: 'Headache',
  cramps: 'Cramps',
  breastTenderness: 'Tender',
  skinChanges: 'Skin',
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export function SymptomTracker() {
  const { data, patchLog } = useLuna()
  const today = todayKey()
  const [selectedDate, setSelectedDate] = useState<DateKey>(today)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  const savedTimer = useRef<number | undefined>(undefined)
  const [focus, setFocus] = useState<SymptomKey>('fatigue')

  const log = data.logs[selectedDate]
  const symptoms = log?.symptoms ?? {}

  useEffect(() => {
    setNote(data.logs[selectedDate]?.symptomNotes ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate])

  useEffect(() => {
    return () => window.clearTimeout(savedTimer.current)
  }, [])

  const flashSaved = () => {
    setSaved(true)
    window.clearTimeout(savedTimer.current)
    savedTimer.current = window.setTimeout(() => setSaved(false), 1600)
  }

  const setSymptom = (key: SymptomKey, value: number | undefined) => {
    patchLog(selectedDate, (current) => {
      const nextSymptoms = { ...current.symptoms }
      if (value === undefined) delete nextSymptoms[key]
      else nextSymptoms[key] = value
      return { ...current, symptoms: nextSymptoms }
    })
    flashSaved()
  }

  const saveNote = () => {
    const trimmed = note.trim()
    if ((log?.symptomNotes ?? '') === trimmed) return
    patchLog(selectedDate, (current) => ({ ...current, symptomNotes: trimmed || undefined }))
    flashSaved()
  }

  const loggedToday = getLoggedSymptoms(log)
  const totalSeverity = getSymptomTotal(log)

  const weekDays = lastNDays(7, today)
  const prevWeekDays = lastNDays(7, addDaysKey(today, -7))
  const thisWeek = useMemo(() => getSymptomAverages(data, weekDays), [data, today])
  const prevWeek = useMemo(() => getSymptomAverages(data, prevWeekDays), [data, today])
  const prevMap = useMemo(() => new Map(prevWeek.map((item) => [item.key, item])), [prevWeek])

  const weekTrend = weekDays.map((day) => {
    const value = data.logs[day]?.symptoms?.[focus]
    return { label: weekdayNarrow(day), severity: typeof value === 'number' ? value : null }
  })
  const focusValues = weekTrend.map((point) => point.severity).filter((value): value is number => value !== null)
  const focusAvg = focusValues.length ? round1(focusValues.reduce((a, b) => a + b, 0) / focusValues.length) : null
  const focusLabel = SYMPTOMS.find((s) => s.key === focus)?.label ?? 'Symptom'

  const monthDays = lastNDays(30, today)
  const monthTotals = monthDays.map((day) => ({
    date: day,
    total: getSymptomTotal(data.logs[day]),
    logged: hasSymptomData(data.logs[day]),
  }))
  const daysWithSymptoms = monthTotals.filter((item) => item.logged).length

  const comparisonRows = SYMPTOMS.map((symptom) => {
    const current = thisWeek.find((item) => item.key === symptom.key)
    const previous = prevMap.get(symptom.key)
    return { symptom, current, previous }
  }).filter((row) => row.current || row.previous)

  const weekAvgData = thisWeek
    .filter((item) => item.avg > 0)
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 8)
    .map((item) => ({ label: SHORT_SYMPTOM_LABELS[item.key], value: item.avg }))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Symptom journal"
        title="How does your body feel today?"
        description="Rate what you notice from 0 to 5 — no judgement, just observation. Over time these notes make patterns (and doctor conversations) easier."
      >
        <DateStepper date={selectedDate} onChange={setSelectedDate} max={today} />
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Daily journal */}
        <Card className="lg:col-span-7 rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <p className="eyebrow">{selectedDate === today ? 'Today' : formatShort(selectedDate)}</p>
              <CardTitle className="display mt-1 text-2xl font-medium">Daily check-in</CardTitle>
            </div>
            <span
              aria-live="polite"
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-opacity duration-300',
                saved ? 'bg-sage-soft text-sage-deep opacity-100' : 'opacity-0',
              )}
            >
              <Check className="size-3.5" /> Saved
            </span>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {GROUPS.map((group) => (
              <section key={group} className="flex flex-col gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{group}</h3>
                <div className="flex flex-col gap-2">
                  {SYMPTOMS.filter((symptom) => symptom.group === group).map((symptom) => {
                    const value = symptoms[symptom.key]
                    return (
                      <div
                        key={symptom.key}
                        className="flex flex-col gap-2 rounded-2xl bg-beige/45 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{symptom.label}</p>
                          <p className="text-xs text-muted-foreground">
                            {symptom.hint}
                            <span className="ml-2 text-foreground/60">
                              {value === undefined ? '· not rated' : `· ${SEVERITY_WORDS[value]}`}
                            </span>
                          </p>
                        </div>
                        <div
                          className="flex shrink-0 items-center gap-1"
                          role="group"
                          aria-label={`${symptom.label} severity from 0 to 5`}
                        >
                          {[0, 1, 2, 3, 4, 5].map((option) => {
                            const selected = value === option
                            return (
                              <button
                                key={option}
                                type="button"
                                aria-pressed={selected}
                                aria-label={option === 0 ? `${symptom.label}: none` : `${symptom.label}: ${option} of 5 — ${SEVERITY_WORDS[option]}`}
                                onClick={() => setSymptom(symptom.key, option)}
                                className={cn(
                                  'grid size-8 place-items-center rounded-full text-xs font-medium transition-all',
                                  selected
                                    ? option === 0
                                      ? 'bg-foreground text-background'
                                      : option <= 2
                                        ? 'bg-sage text-white'
                                        : 'bg-terracotta text-white'
                                    : 'bg-card text-muted-foreground hover:bg-blush/60 hover:text-foreground',
                                )}
                              >
                                {option}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="symptom-notes">Notes for this day</Label>
              <Textarea
                id="symptom-notes"
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                onBlur={saveNote}
                placeholder="Anything else you noticed — skin, energy, sleep, mood…"
              />
              <span className="text-xs text-muted-foreground">Saved automatically when you leave the box.</span>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Summary */}
          <Card className="rounded-[1.9rem] bg-gradient-to-br from-card via-card to-blush/30 ring-0 [--card-spacing:1.25rem]">
            <CardHeader>
              <p className="eyebrow">This day</p>
              <CardTitle className="display text-2xl font-medium">Today&apos;s summary</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {!hasSymptomData(log) ? (
                <EmptyState
                  icon={Activity}
                  title="Nothing logged for this day yet"
                  description="Tap a number for anything you notice. A day with no symptoms is worth recording too."
                />
              ) : loggedToday.length === 0 ? (
                <SoftNote tone="sage" icon={Check}>
                  No symptoms recorded for this day — a calm day is useful information too.
                </SoftNote>
              ) : (
                <>
                  <div className="flex items-end gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Total severity</p>
                      <p className="display text-5xl leading-none">{totalSeverity}</p>
                    </div>
                    <div className="pb-1">
                      <p className="text-sm font-medium">
                        {loggedToday.length} symptom{loggedToday.length === 1 ? '' : 's'} noticed
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {totalSeverity <= 3 ? 'A lighter day.' : totalSeverity <= 8 ? 'Moderate — be gentle with yourself.' : 'A heavier day. Rest is allowed.'}
                      </p>
                    </div>
                  </div>
                  <ul className="flex flex-col gap-2.5">
                    {loggedToday.map((item) => (
                      <li key={item.key} className="flex items-center justify-between gap-3">
                        <span className="text-sm">{item.label}</span>
                        <span className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">{SEVERITY_WORDS[item.severity]}</span>
                          <span className="flex items-center gap-1" aria-hidden="true">
                            {[1, 2, 3, 4, 5].map((dot) => (
                              <span
                                key={dot}
                                className={cn('size-1.5 rounded-full', dot <= item.severity ? 'bg-terracotta' : 'bg-muted')}
                              />
                            ))}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </CardContent>
          </Card>

          {/* Weekly view */}
          <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Weekly view</p>
                <CardTitle className="display text-2xl font-medium">Seven-day symptom trend</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="focus-symptom" className="text-xs text-muted-foreground">
                  Focus symptom
                </Label>
                <Select items={SYMPTOM_ITEMS} value={focus} onValueChange={(value) => setFocus(value as SymptomKey)}>
                  <SelectTrigger id="focus-symptom" className="w-52 bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {SYMPTOMS.map((symptom) => (
                        <SelectItem key={symptom.key} value={symptom.key}>
                          {symptom.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              {focusValues.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                  No {focusLabel.toLowerCase()} ratings in the last 7 days yet.
                </p>
              ) : (
                <TrendChart
                  data={weekTrend}
                  series={[{ key: 'severity', label: focusLabel, color: 'var(--terracotta)' }]}
                  height={180}
                  yMin={0}
                  yMax={5}
                  showDots
                />
              )}
              <p className="text-xs leading-relaxed text-muted-foreground">
                {focusAvg !== null
                  ? `${focusLabel} averaged ${focusAvg}/5 over ${focusValues.length} logged day${focusValues.length === 1 ? '' : 's'} this week.`
                  : 'Rate a symptom to start seeing its weekly trend.'}
              </p>
            </CardContent>
          </Card>

          {/* Monthly view */}
          <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
            <CardHeader>
              <p className="eyebrow">Monthly view</p>
              <CardTitle className="display text-2xl font-medium">Last 30 days</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="grid grid-cols-10 gap-1.5">
                {monthTotals.map((item) => {
                  const level = !item.logged ? 'none' : item.total === 0 ? 'calm' : item.total <= 3 ? 'light' : item.total <= 8 ? 'moderate' : 'heavy'
                  return (
                    <span
                      key={item.date}
                      title={
                        item.logged
                          ? `${formatShort(item.date)} — total severity ${item.total}`
                          : `${formatShort(item.date)} — not logged`
                      }
                      className={cn(
                        'aspect-square rounded-md',
                        level === 'none' && 'bg-muted/70',
                        level === 'calm' && 'bg-sage-soft',
                        level === 'light' && 'bg-sage/40',
                        level === 'moderate' && 'bg-blush',
                        level === 'heavy' && 'bg-terracotta/65',
                      )}
                    />
                  )
                })}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.7rem] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-muted/70" /> Not logged</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-sage-soft" /> No symptoms</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-sage/40" /> Light</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-blush" /> Moderate</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-terracotta/65" /> Heavier</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Symptoms were logged on {daysWithSymptoms} of the last 30 days. Each square shows the total severity for
                that day.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Historical comparison */}
      <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
        <CardHeader>
          <p className="eyebrow">Historical comparison</p>
          <CardTitle className="display text-2xl font-medium">This week compared with last week</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div>
            {comparisonRows.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="Comparisons will appear once you log symptoms"
                description="After a few days of check-ins, you'll see how this week compares with the week before."
              />
            ) : (
              <ul className="flex flex-col divide-y divide-border/60">
                {comparisonRows.map(({ symptom, current, previous }) => {
                  const delta =
                    current && previous ? round1(current.avg - previous.avg) : null
                  return (
                    <li key={symptom.key} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0 truncate text-sm">{symptom.label}</span>
                      <span className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                        <span className="text-foreground/80">
                          {current ? `${current.avg}/5` : '—'}
                          <span className="ml-1 text-muted-foreground">vs {previous ? `${previous.avg}/5` : '—'}</span>
                        </span>
                        {delta === null ? (
                          current && !previous ? (
                            <Chip tone="neutral">New</Chip>
                          ) : (
                            <Chip tone="neutral">No week before</Chip>
                          )
                        ) : delta <= -0.4 ? (
                          <Chip tone="sage">
                            <TrendingDown className="size-3" /> Lighter
                          </Chip>
                        ) : delta >= 0.4 ? (
                          <Chip tone="terracotta">
                            <TrendingUp className="size-3" /> More noticeable
                          </Chip>
                        ) : (
                          <Chip tone="neutral">
                            <Minus className="size-3" /> Similar
                          </Chip>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <div>
            {weekAvgData.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                No symptom averages for this week yet.
              </p>
            ) : (
              <>
                <p className="mb-1 text-sm font-medium">Average severity this week</p>
                <BarSeries
                  data={weekAvgData}
                  label="Average severity"
                  color="var(--terracotta)"
                  height={200}
                  domainMax={5}
                  suffix="/5"
                />
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <SoftNote tone="lavender" icon={Info}>
        Symptom ratings are your own observations on a 0–5 scale — they are not a diagnosis. Bring anything that worries
        you, especially changes that persist, to your doctor.
      </SoftNote>
    </div>
  )
}
