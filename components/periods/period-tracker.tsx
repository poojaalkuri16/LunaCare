'use client'

import { CalendarPlus, Info, Pencil, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { BarSeries } from '@/components/charts'
import { Chip, EmptyState, PageHeader, ScoreRing, SoftNote } from '@/components/common'
import { CycleCalendar } from '@/components/periods/cycle-calendar'
import { CycleMoon } from '@/components/periods/cycle-moon'
import { PeriodDialog } from '@/components/periods/period-dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { diffDays, formatMedium, formatShort, todayKey } from '@/lib/date'
import { averageFromRecentCycles, FLOW_OPTIONS, getCycleInfo, PHASE_META } from '@/lib/health'
import { useLuna } from '@/lib/store'
import type { PeriodRecord } from '@/lib/types'

const CALC_COUNT_ITEMS = { '3': '3 cycles', '4': '4 cycles', '5': '5 cycles', '6': '6 cycles' }

export function PeriodTracker() {
  const { data, updateProfile, deletePeriod } = useLuna()
  const today = todayKey()
  const cycle = getCycleInfo(data, today)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<PeriodRecord | null>(null)
  const [periodToDelete, setPeriodToDelete] = useState<PeriodRecord | null>(null)
  const [avgInput, setAvgInput] = useState(String(data.profile.avgCycleLength))
  const [durInput, setDurInput] = useState(String(data.profile.periodDuration))
  const [calcCount, setCalcCount] = useState('3')
  const [settingsError, setSettingsError] = useState<string | null>(null)

  useEffect(() => {
    setAvgInput(String(data.profile.avgCycleLength))
    setDurInput(String(data.profile.periodDuration))
  }, [data.profile.avgCycleLength, data.profile.periodDuration])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('log') === '1') {
      setEditing(null)
      setDialogOpen(true)
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  const historyRows = useMemo(() => [...cycle.history.rows].reverse(), [cycle.history.rows])
  const lengthChart = useMemo(
    () =>
      cycle.history.rows
        .filter((row) => typeof row.length === 'number')
        .slice(-8)
        .map((row) => ({ label: formatShort(row.startDate), value: row.length as number })),
    [cycle.history.rows],
  )
  const completedLengths = cycle.history.lengths.length
  const daysSinceLast = cycle.lastStart ? diffDays(today, cycle.lastStart) : null

  const openAdd = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (period: PeriodRecord) => {
    setEditing(period)
    setDialogOpen(true)
  }

  const saveCycleSettings = () => {
    const avg = Number(avgInput)
    const dur = Number(durInput)
    if (!Number.isFinite(avg) || avg < 20 || avg > 90) {
      setSettingsError('Average cycle length should be between 20 and 90 days.')
      return
    }
    if (!Number.isFinite(dur) || dur < 1 || dur > 14) {
      setSettingsError('Period duration should be between 1 and 14 days.')
      return
    }
    setSettingsError(null)
    updateProfile({ avgCycleLength: Math.round(avg), periodDuration: Math.round(dur) })
    toast.success('Cycle settings saved', { description: `Average ${Math.round(avg)} days · period ${Math.round(dur)} days.` })
  }

  const applyCalculatedAverage = () => {
    if (completedLengths < 3) return
    const requested = Number(calcCount)
    const used = Math.min(requested, completedLengths)
    const value = averageFromRecentCycles(data.periods, used)
    if (!value) {
      toast.error('Could not calculate an average yet', { description: 'Log at least two complete cycles first.' })
      return
    }
    const clamped = Math.min(90, Math.max(20, value))
    updateProfile({ avgCycleLength: clamped })
    toast.success(`Average set to ${clamped} days`, { description: `Calculated from your last ${used} completed cycles.` })
  }

  const confirmDelete = () => {
    if (!periodToDelete) return
    deletePeriod(periodToDelete.id)
    toast.success('Period removed', { description: 'Your predictions were recalculated from the remaining history.' })
    setPeriodToDelete(null)
  }

  const flowLabel = (value: string) => FLOW_OPTIONS.find((option) => option.key === value)?.label ?? value

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Period Tracker"
        title="Your cycle, without the alarm bells."
        description="Log periods, see your cycle day, understand delays gently and watch your history become clearer over time. Predictions are always estimates."
      >
        <Button className="rounded-full" onClick={openAdd}>
          <CalendarPlus data-icon="inline-start" />
          Log a period
        </Button>
      </PageHeader>

      {/* Overview */}
      <Card className="rounded-[1.9rem] bg-gradient-to-br from-card via-card to-blush/35 ring-0 shadow-[0_26px_60px_-42px_rgba(52,58,53,0.45)] [--card-spacing:1.25rem]">
        <CardContent className="flex flex-col gap-6">
          {!cycle.hasData ? (
            <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
              <div>
                <p className="eyebrow">Current cycle</p>
                <h2 className="display mt-2 text-3xl sm:text-4xl">Every rhythm starts with one date.</h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  Add your most recent period start date. LunaCare will work out your cycle day, estimate the next period
                  from your average cycle length and map your cycle history as you go.
                </p>
                <Button className="mt-4 rounded-full" onClick={openAdd}>
                  <CalendarPlus data-icon="inline-start" />
                  Log your last period
                </Button>
              </div>
              <div className="hidden justify-self-end opacity-90 md:block">
                <ScoreRing value={0} max={30} size={140} stroke={10} tone="terracotta" ariaLabel="No cycle data yet">
                  <span className="display text-4xl leading-none">—</span>
                  <span className="mt-1 text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground">cycle day</span>
                </ScoreRing>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-5">
                  <ScoreRing
                    value={Math.min(cycle.cycleDay ?? 1, cycle.avgCycleLength)}
                    max={cycle.avgCycleLength}
                    size={132}
                    stroke={11}
                    tone={cycle.overdue ? 'terracotta' : 'sage'}
                    ariaLabel={`Cycle day ${cycle.cycleDay} of an estimated ${cycle.avgCycleLength} day cycle`}
                  >
                    <span className="display text-[2.4rem] leading-none">{cycle.cycleDay}</span>
                    <span className="mt-1 text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground">
                      day of ~{cycle.avgCycleLength}
                    </span>
                  </ScoreRing>
                  <div>
                    <p className="eyebrow">Current cycle</p>
                    <h2 className="display mt-1 text-3xl sm:text-4xl">Cycle day {cycle.cycleDay}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {cycle.phase && <Chip tone="lavender">{PHASE_META[cycle.phase].label} · estimate</Chip>}
                      {cycle.onPeriod && <Chip tone="terracotta">In your period window</Chip>}
                      {cycle.overdue && cycle.daysDelayed ? (
                        <Chip tone="terracotta">{cycle.daysDelayed} day{cycle.daysDelayed === 1 ? '' : 's'} later than estimate</Chip>
                      ) : cycle.daysRemaining === 0 ? (
                        <Chip tone="sage">Expected today</Chip>
                      ) : cycle.daysRemaining !== undefined ? (
                        <Chip tone="sage">{cycle.daysRemaining} day{cycle.daysRemaining === 1 ? '' : 's'} until expected</Chip>
                      ) : null}
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl bg-card/70 p-4 text-sm sm:grid-cols-3 lg:min-w-[26rem]">
                  <div>
                    <dt className="text-xs text-muted-foreground">Last period start</dt>
                    <dd className="mt-0.5 font-medium">{cycle.lastStart ? formatMedium(cycle.lastStart) : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Next expected</dt>
                    <dd className="mt-0.5 font-medium">{cycle.nextExpected ? formatMedium(cycle.nextExpected) : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Average cycle</dt>
                    <dd className="mt-0.5 font-medium">{cycle.avgCycleLength} days</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Period duration</dt>
                    <dd className="mt-0.5 font-medium">{cycle.periodDuration} days</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Days since start</dt>
                    <dd className="mt-0.5 font-medium">{daysSinceLast !== null ? `${daysSinceLast} days` : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Completed cycles</dt>
                    <dd className="mt-0.5 font-medium">{completedLengths} logged</dd>
                  </div>
                </dl>
              </div>

              {cycle.overdue && cycle.daysDelayed ? (
                <SoftNote tone="terracotta" icon={Info} title={`Your period is ${cycle.daysDelayed} day${cycle.daysDelayed === 1 ? '' : 's'} later than the estimate.`}>
                  A delayed period is not necessarily caused by PCOS. If pregnancy is possible, consider a pregnancy test.
                  If your period is absent for 90 days or more, or you feel unwell, seek medical evaluation. Your next
                  prediction stays as an estimate until a new period is actually logged.
                </SoftNote>
              ) : daysSinceLast !== null && daysSinceLast >= 90 ? (
                <SoftNote tone="terracotta" icon={Info} title={`It has been ${daysSinceLast} days since your last logged period.`}>
                  Periods absent for 90 days or more are worth discussing with a doctor. A delayed period can have many
                  causes — this is a gentle prompt, not a diagnosis.
                </SoftNote>
              ) : cycle.phase ? (
                <SoftNote tone="lavender" icon={Sparkles}>
                  {PHASE_META[cycle.phase].description}
                </SoftNote>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      {/* Calendar + moon */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7 rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader>
            <p className="eyebrow">Cycle calendar</p>
            <CardTitle className="display text-2xl font-medium">Months at a glance</CardTitle>
          </CardHeader>
          <CardContent>
            <CycleCalendar cycle={cycle} logs={data.logs} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader>
            <p className="eyebrow">Cycle moon</p>
            <CardTitle className="display text-2xl font-medium">Your lunar rhythm</CardTitle>
          </CardHeader>
          <CardContent>
            <CycleMoon cycle={cycle} />
          </CardContent>
        </Card>
      </div>

      {/* History */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7 rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader>
            <p className="eyebrow">Cycle history</p>
            <CardTitle className="display text-2xl font-medium">Patterns across your cycles</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { label: 'Average cycle', value: cycle.history.average !== null ? `${cycle.history.average} days` : '—' },
                { label: 'Shortest', value: cycle.history.shortest !== null ? `${cycle.history.shortest} days` : '—' },
                { label: 'Longest', value: cycle.history.longest !== null ? `${cycle.history.longest} days` : '—' },
                { label: 'Variability', value: cycle.history.variability !== null ? `${cycle.history.variability} days` : '—' },
                { label: 'Avg period length', value: cycle.history.avgDuration !== null ? `${cycle.history.avgDuration} days` : '—' },
                { label: 'Delayed cycles', value: `${cycle.history.delayedCount}` },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl bg-beige/55 p-3.5">
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p className="display mt-1 text-xl">{stat.value}</p>
                </div>
              ))}
            </div>

            {lengthChart.length > 0 ? (
              <div>
                <p className="mb-1 text-sm font-medium">Days between period starts</p>
                <BarSeries
                  data={lengthChart}
                  label="Cycle length (days)"
                  color="var(--terracotta)"
                  height={190}
                  suffix=" days"
                  domainMax={Math.max(45, ...lengthChart.map((point) => point.value + 6))}
                />
              </div>
            ) : (
              <EmptyState
                icon={CalendarPlus}
                title="Cycle lengths will appear here"
                description="Log at least two period starts and LunaCare calculates your actual cycle lengths, shortest, longest and variability."
              />
            )}

            {historyRows.length > 0 && (
              <ul className="flex flex-col gap-2.5">
                {historyRows.map((row) => {
                  const period = data.periods.find((item) => item.id === row.id)
                  if (!period) return null
                  return (
                    <li key={row.id} className="rounded-2xl border border-border/70 bg-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium">
                            {formatMedium(row.startDate)}
                            {period.endDate ? ` – ${formatMedium(period.endDate)}` : ' · ongoing'}
                          </p>
                          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            <span>{row.duration} day{row.duration === 1 ? '' : 's'}</span>
                            {row.length !== undefined && <span>Cycle length {row.length} days</span>}
                            <span>Flow {flowLabel(period.flow).toLowerCase()}</span>
                            <span>Cramps {period.cramps}/5</span>
                            <span>Pain {period.pain}/10</span>
                          </p>
                          {period.notes && <p className="mt-1.5 text-xs italic text-muted-foreground">&ldquo;{period.notes}&rdquo;</p>}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <Button variant="ghost" size="icon-sm" aria-label={`Edit period starting ${formatMedium(row.startDate)}`} onClick={() => openEdit(period)}>
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete period starting ${formatMedium(row.startDate)}`}
                            onClick={() => setPeriodToDelete(period)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {row.ongoing && <Chip tone="sage">Current cycle</Chip>}
                        {row.delayedDays !== undefined && row.delayedDays > 0 && (
                          <Chip tone="terracotta">{row.delayedDays} day{row.delayedDays === 1 ? '' : 's'} later than estimate</Chip>
                        )}
                        {period.clots && <Chip tone="neutral">Clots: {period.clots.toLowerCase()}</Chip>}
                        {period.bloodColor && <Chip tone="neutral">{period.bloodColor}</Chip>}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Cycle settings */}
        <Card className="lg:col-span-5 h-fit rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader>
            <p className="eyebrow">Cycle settings</p>
            <CardTitle className="display text-2xl font-medium">Tune your predictions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cycle-avg">Average cycle length (days)</Label>
                <Input
                  id="cycle-avg"
                  type="number"
                  min={20}
                  max={90}
                  value={avgInput}
                  onChange={(event) => setAvgInput(event.target.value)}
                  className="bg-card"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cycle-dur">Period duration (days)</Label>
                <Input
                  id="cycle-dur"
                  type="number"
                  min={1}
                  max={14}
                  value={durInput}
                  onChange={(event) => setDurInput(event.target.value)}
                  className="bg-card"
                />
              </div>
            </div>
            {settingsError && (
              <p role="alert" className="rounded-xl bg-terracotta-soft px-3.5 py-2.5 text-sm text-terracotta-deep">
                {settingsError}
              </p>
            )}
            <Button type="button" className="w-fit rounded-full" onClick={saveCycleSettings}>
              Save cycle settings
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">
              The default is a 30-day cycle and a 5-day period. Changing these only affects estimates — your logged dates
              always stay exactly as you entered them.
            </p>

            <div className="h-px bg-border/70" />

            <div className="flex flex-col gap-3">
              <p className="text-sm font-medium">Calculate my average from real cycles</p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="cycle-count" className="text-xs text-muted-foreground">
                    Use my last
                  </Label>
                  <Select items={CALC_COUNT_ITEMS} value={calcCount} onValueChange={(value) => setCalcCount(String(value))}>
                    <SelectTrigger id="cycle-count" className="w-32 bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {['3', '4', '5', '6'].map((value) => (
                          <SelectItem key={value} value={value}>
                            {value} cycles
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full bg-card"
                  onClick={applyCalculatedAverage}
                  disabled={completedLengths < 3}
                >
                  Calculate average
                </Button>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {completedLengths >= 3
                  ? `You have ${completedLengths} completed cycle length${completedLengths === 1 ? '' : 's'} to average. This will update your average cycle length.`
                  : `Log at least 3 completed cycles to calculate your own average. You currently have ${completedLengths}.`}
              </p>
            </div>

            <SoftNote tone="lavender" icon={Info}>
              Expected next period = last period start + your average cycle length. A delay is only counted until a new
              period is logged — LunaCare never marks a period as started for you.
            </SoftNote>
          </CardContent>
        </Card>
      </div>

      <PeriodDialog open={dialogOpen} onOpenChange={setDialogOpen} period={editing} />

      <AlertDialog open={Boolean(periodToDelete)} onOpenChange={(open) => !open && setPeriodToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this period record?</AlertDialogTitle>
            <AlertDialogDescription>
              {periodToDelete
                ? `The period starting ${formatMedium(periodToDelete.startDate)} will be removed. Your cycle history and predictions will be recalculated. This can't be undone.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Delete period
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
