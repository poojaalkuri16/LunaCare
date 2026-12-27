'use client'

import {
  Activity,
  Bike,
  ClipboardCheck,
  Dumbbell,
  Footprints,
  Minus,
  Moon,
  PersonStanding,
  Plus,
  Settings2,
  Trash2,
  Wind,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CheckInDialog } from '@/components/check-in-dialog'
import { Chip, DateStepper, Meter, PageHeader } from '@/components/common'
import { HabitsCard } from '@/components/lifestyle/habits-card'
import { JournalCard } from '@/components/lifestyle/journal-card'
import { MedicationsCard } from '@/components/lifestyle/medications-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatHoursMinutes, sleepDurationMinutes, todayKey } from '@/lib/date'
import { ACTIVITY_TYPES, MOODS } from '@/lib/health'
import { useLuna } from '@/lib/store'
import type { ActivityType, DateKey, MoodKey } from '@/lib/types'
import { cn } from '@/lib/utils'

const ACTIVITY_ITEMS = Object.fromEntries(ACTIVITY_TYPES.map((option) => [option.key, option.label]))

const ACTIVITY_ICONS: Record<ActivityType, typeof Activity> = {
  walking: Footprints,
  strength: Dumbbell,
  yoga: PersonStanding,
  cycling: Bike,
  other: Activity,
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function HydrationCard({ date }: { date: DateKey }) {
  const { data, addWater, updateProfile } = useLuna()
  const water = data.logs[date]?.waterMl ?? 0
  const goal = data.profile.waterGoalMl
  const pct = Math.min(100, Math.round((water / Math.max(1, goal)) * 100))
  const [editingGoal, setEditingGoal] = useState(false)
  const [goalInput, setGoalInput] = useState(String(goal))

  useEffect(() => {
    setGoalInput(String(goal))
  }, [goal])

  const saveGoal = () => {
    const value = Math.round(Number(goalInput))
    if (!Number.isFinite(value) || value < 500 || value > 8000) {
      toast.error('Choose a water goal between 500 and 8000 ml.')
      return
    }
    updateProfile({ waterGoalMl: value })
    setEditingGoal(false)
    toast.success('Hydration goal updated', { description: `${value} ml a day — a gentle target.` })
  }

  return (
    <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Hydration</p>
          <CardTitle className="display mt-1 text-2xl font-medium">Water today</CardTitle>
        </div>
        <Button variant="ghost" size="sm" className="rounded-full" onClick={() => setEditingGoal((value) => !value)}>
          <Settings2 data-icon="inline-start" />
          Goal
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-3">
          <p className="display text-5xl leading-none">
            {water}
            <span className="ml-1 text-xl text-muted-foreground">ml</span>
          </p>
          <div className="text-right text-sm">
            <p className="font-medium tabular-nums">{pct}%</p>
            <p className="text-xs text-muted-foreground">of {goal} ml</p>
          </div>
        </div>
        <Meter label="Hydration progress" value={water} max={goal} valueLabel={`${water} / ${goal} ml`} tone="lavender" />
        <div className="flex flex-wrap gap-2">
          {[150, 250, 500].map((amount) => (
            <Button key={amount} variant="outline" size="sm" className="rounded-full bg-card" onClick={() => addWater(date, amount)}>
              <Plus data-icon="inline-start" />
              {amount} ml
            </Button>
          ))}
          {water > 0 && (
            <Button variant="ghost" size="sm" className="rounded-full" onClick={() => addWater(date, -250)}>
              <Minus data-icon="inline-start" />
              250 ml
            </Button>
          )}
        </div>
        {editingGoal ? (
          <div className="flex flex-wrap items-end gap-2 rounded-2xl bg-beige/60 p-3.5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="water-goal" className="text-xs text-muted-foreground">
                Daily goal (ml)
              </Label>
              <Input
                id="water-goal"
                type="number"
                min={500}
                max={8000}
                step={50}
                value={goalInput}
                onChange={(event) => setGoalInput(event.target.value)}
                className="w-32 bg-card"
              />
            </div>
            <Button size="sm" className="rounded-full" onClick={saveGoal}>
              Save goal
            </Button>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {water >= goal ? 'Goal reached — lovely.' : `${Math.max(0, goal - water)} ml to go. Sips count.`}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function SleepCard({ date }: { date: DateKey }) {
  const { data, patchLog } = useLuna()
  const sleep = data.logs[date]?.sleep
  const target = data.profile.sleepTargetHrs
  const [bedtime, setBedtime] = useState('23:00')
  const [wakeTime, setWakeTime] = useState('07:00')
  const [quality, setQuality] = useState(3)

  useEffect(() => {
    const current = data.logs[date]?.sleep
    setBedtime(current?.bedtime ?? '23:00')
    setWakeTime(current?.wakeTime ?? '07:00')
    setQuality(current?.quality ?? 3)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  const minutes = sleepDurationMinutes(bedtime, wakeTime)
  const hours = minutes / 60

  const save = () => {
    if (!bedtime || !wakeTime) {
      toast.error('Add both a bedtime and a wake-up time.')
      return
    }
    if (minutes <= 0 || minutes > 20 * 60) {
      toast.error('Wake-up time should be after bedtime (within 20 hours).')
      return
    }
    patchLog(date, (current) => ({ ...current, sleep: { bedtime, wakeTime, quality } }))
    toast.success('Sleep saved', { description: `${formatHoursMinutes(minutes)} asleep · quality ${quality}/5` })
  }

  return (
    <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Sleep</p>
          <CardTitle className="display mt-1 text-2xl font-medium">Last night&apos;s rest</CardTitle>
        </div>
        <Chip tone="lavender">
          <Moon className="size-3" /> target {target}h
        </Chip>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {sleep && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-beige/60 px-3.5 py-2.5 text-sm">
            <span className="font-medium">{formatHoursMinutes(sleepDurationMinutes(sleep.bedtime, sleep.wakeTime))} asleep</span>
            <span className="text-muted-foreground">
              {sleep.bedtime} → {sleep.wakeTime} · quality {sleep.quality}/5
            </span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="lifestyle-bedtime" className="text-xs text-muted-foreground">
              Bedtime
            </Label>
            <Input id="lifestyle-bedtime" type="time" value={bedtime} onChange={(event) => setBedtime(event.target.value)} className="bg-card" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="lifestyle-wake" className="text-xs text-muted-foreground">
              Wake-up time
            </Label>
            <Input id="lifestyle-wake" type="time" value={wakeTime} onChange={(event) => setWakeTime(event.target.value)} className="bg-card" />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">
            Sleep quality <span className="font-normal text-muted-foreground">· {quality}/5</span>
          </span>
          <div className="flex gap-1.5" role="group" aria-label="Sleep quality">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={quality === value}
                aria-label={`Sleep quality ${value} of 5`}
                onClick={() => setQuality(value)}
                className={cn(
                  'h-9 flex-1 rounded-full text-sm font-medium transition-colors',
                  quality === value ? 'bg-plum text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-beige',
                )}
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {formatHoursMinutes(minutes)} between bedtime and waking
            {hours >= target ? ' — meets your target.' : hours > 0 ? ` — ${Math.max(0, Math.round((target - hours) * 10) / 10)}h short of your ${target}h target.` : ''}
          </span>
          <Button size="sm" className="rounded-full" onClick={save}>
            Save sleep
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function ActivityCard({ date }: { date: DateKey }) {
  const { data, patchLog } = useLuna()
  const activities = data.logs[date]?.activities ?? []
  const target = data.profile.activityTargetMins
  const totalMinutes = activities.reduce((sum, item) => sum + item.minutes, 0)
  const totalSteps = activities.reduce((sum, item) => sum + item.steps, 0)
  const [type, setType] = useState<ActivityType>('walking')
  const [minutes, setMinutes] = useState('20')
  const [steps, setSteps] = useState('')

  const add = () => {
    const mins = Math.round(Number(minutes))
    const stepCount = Math.round(Number(steps) || 0)
    if (!Number.isFinite(mins) || mins <= 0) {
      toast.error('Add how many minutes you moved.')
      return
    }
    if (mins > 600 || stepCount < 0 || stepCount > 100000) {
      toast.error('Those numbers look unusual — please check minutes and steps.')
      return
    }
    patchLog(date, (current) => ({
      ...current,
      activities: [...current.activities, { id: makeId('act'), type, minutes: mins, steps: stepCount }],
    }))
    setMinutes('20')
    setSteps('')
    toast.success('Activity added', { description: `${ACTIVITY_TYPES.find((item) => item.key === type)?.label} · ${mins} min` })
  }

  const remove = (id: string) => {
    patchLog(date, (current) => ({ ...current, activities: current.activities.filter((item) => item.id !== id) }))
  }

  return (
    <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Movement</p>
          <CardTitle className="display mt-1 text-2xl font-medium">Movement that meets you</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Chip tone={totalMinutes >= target ? 'sage' : 'neutral'}>
            {totalMinutes} min{totalMinutes === 1 ? '' : 's'} moved
          </Chip>
          {totalSteps > 0 && <Chip tone="neutral">{totalSteps.toLocaleString('en-IN')} steps</Chip>}
          <Chip tone="neutral">Gentle target {target} min</Chip>
        </div>
        <Meter label="Movement today" value={totalMinutes} max={target} valueLabel={`${totalMinutes} / ${target} min`} tone="terracotta" />

        {activities.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-3.5 py-3 text-xs text-muted-foreground">
            Nothing logged yet. Even a 10-minute walk after a meal counts.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {activities.map((item) => {
              const Icon = ACTIVITY_ICONS[item.type]
              return (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-beige/55 px-3.5 py-2.5">
                  <span className="flex min-w-0 items-center gap-2.5 text-sm">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-card text-terracotta-deep">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium">{ACTIVITY_TYPES.find((option) => option.key === item.type)?.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {item.minutes} min{item.steps > 0 ? ` · ${item.steps.toLocaleString('en-IN')} steps` : ''}
                      </span>
                    </span>
                  </span>
                  <Button variant="ghost" size="icon-sm" aria-label="Remove activity" onClick={() => remove(item.id)}>
                    <Trash2 />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}

        <div className="rounded-2xl border border-border/70 p-3.5">
          <div className="grid gap-3 sm:grid-cols-[1fr_110px_110px]">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activity-type" className="text-xs text-muted-foreground">
                Activity
              </Label>
              <Select items={ACTIVITY_ITEMS} value={type} onValueChange={(value) => setType(value as ActivityType)}>
                <SelectTrigger id="activity-type" className="w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {ACTIVITY_TYPES.map((option) => (
                      <SelectItem key={option.key} value={option.key}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activity-minutes" className="text-xs text-muted-foreground">
                Minutes
              </Label>
              <Input
                id="activity-minutes"
                type="number"
                min={1}
                max={600}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                className="bg-card"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activity-steps" className="text-xs text-muted-foreground">
                Steps (optional)
              </Label>
              <Input
                id="activity-steps"
                type="number"
                min={0}
                max={100000}
                value={steps}
                onChange={(event) => setSteps(event.target.value)}
                placeholder="e.g. 4000"
                className="bg-card"
              />
            </div>
          </div>
          <Button size="sm" className="mt-3 rounded-full" onClick={add}>
            <Plus data-icon="inline-start" />
            Add activity
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

const STRESS_WORDS = ['Very low', 'Low', 'Moderate', 'High', 'Very high']

function MoodCard({ date }: { date: DateKey }) {
  const { data, patchLog } = useLuna()
  const log = data.logs[date]
  const [journal, setJournal] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setJournal(data.logs[date]?.journal ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  const setStress = (value: number) => {
    patchLog(date, (current) => ({ ...current, stress: value }))
  }

  const setMood = (value: MoodKey) => {
    patchLog(date, (current) => ({ ...current, mood: value }))
  }

  const saveJournal = () => {
    const trimmed = journal.trim()
    patchLog(date, (current) => ({ ...current, journal: trimmed || undefined }))
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1600)
    toast.success('Journal line saved')
  }

  return (
    <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
      <CardHeader>
        <p className="eyebrow">Stress &amp; mood</p>
        <CardTitle className="display text-2xl font-medium">How today feels inside</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Wind className="size-4 text-terracotta-deep" /> Stress level
            <span className="font-normal text-muted-foreground">
              {typeof log?.stress === 'number' ? `· ${log.stress}/5 ${STRESS_WORDS[log.stress - 1]}` : '· not logged'}
            </span>
          </span>
          <div className="flex gap-1.5" role="group" aria-label="Stress level">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={log?.stress === value}
                aria-label={`Stress ${value} of 5 — ${STRESS_WORDS[value - 1]}`}
                onClick={() => setStress(value)}
                className={cn(
                  'h-10 flex-1 rounded-full text-sm font-medium transition-colors',
                  log?.stress === value ? 'bg-terracotta text-white' : 'bg-muted text-muted-foreground hover:bg-beige',
                )}
              >
                {value}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Mood</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Mood">
            {MOODS.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={log?.mood === item.key}
                onClick={() => setMood(item.key)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                  log?.mood === item.key
                    ? 'border-plum bg-plum text-primary-foreground'
                    : 'border-border bg-card text-foreground/75 hover:bg-muted',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lifestyle-journal">A line about today</Label>
          <Textarea
            id="lifestyle-journal"
            rows={3}
            value={journal}
            onChange={(event) => setJournal(event.target.value)}
            placeholder="What filled your cup? What emptied it?"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">{saved ? 'Saved.' : 'A sentence is plenty.'}</span>
            <Button size="sm" variant="outline" className="rounded-full bg-card" onClick={saveJournal}>
              Save line
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function LifestyleTracker() {
  const { data } = useLuna()
  const today = todayKey()
  const [selectedDate, setSelectedDate] = useState<DateKey>(today)
  const [checkInOpen, setCheckInOpen] = useState(false)
  const log = data.logs[selectedDate]

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('checkin') === '1') {
      setCheckInOpen(true)
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Lifestyle"
        title="Care beyond the plate."
        description="Hydration, sleep, movement, stress, gentle habits, medications and a private journal — the small things that shape how you feel."
      >
        <DateStepper date={selectedDate} onChange={setSelectedDate} max={today} />
        <Button className="rounded-full" onClick={() => setCheckInOpen(true)}>
          <ClipboardCheck data-icon="inline-start" />
          {log?.checkInDone ? 'Update check-in' : 'Daily check-in'}
        </Button>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-5">
          <HydrationCard date={selectedDate} />
          <SleepCard date={selectedDate} />
        </div>
        <div className="flex flex-col gap-5 lg:col-span-7">
          <ActivityCard date={selectedDate} />
          <MoodCard date={selectedDate} />
        </div>
      </div>

      <HabitsCard />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <JournalCard />
        </div>
        <div className="lg:col-span-5">
          <MedicationsCard date={selectedDate} />
        </div>
      </div>

      <CheckInDialog open={checkInOpen} onOpenChange={setCheckInOpen} date={today} />
    </div>
  )
}
