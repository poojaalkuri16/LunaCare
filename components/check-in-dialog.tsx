'use client'

import { Check, Droplets, Moon, Wind } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatHoursMinutes, sleepDurationMinutes, todayKey } from '@/lib/date'
import { MOODS } from '@/lib/health'
import { useLuna } from '@/lib/store'
import type { MoodKey } from '@/lib/types'
import { cn } from '@/lib/utils'

const RATING_LABELS = ['Very low', 'Low', 'Okay', 'Good', 'High']

export function CheckInDialog({
  open,
  onOpenChange,
  date = todayKey(),
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  date?: string
}) {
  const { data, patchLog, addWater, celebrate } = useLuna()
  const log = data.logs[date]
  const [bedtime, setBedtime] = useState('23:00')
  const [wakeTime, setWakeTime] = useState('07:00')
  const [quality, setQuality] = useState(3)
  const [stress, setStress] = useState(2)
  const [mood, setMood] = useState<MoodKey>('calm')
  const [reflection, setReflection] = useState('')
  const [pendingWater, setPendingWater] = useState(0)

  useEffect(() => {
    if (!open) return
    const current = data.logs[date]
    setBedtime(current?.sleep?.bedtime ?? '23:00')
    setWakeTime(current?.sleep?.wakeTime ?? '07:00')
    setQuality(current?.sleep?.quality ?? 3)
    setStress(current?.stress ?? 2)
    setMood(current?.mood ?? 'calm')
    setReflection(current?.journal ?? '')
    setPendingWater(0)
    // Only re-sync when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, date])

  const finalWater = Math.max(0, (log?.waterMl ?? 0) + pendingWater)
  const sleepMins = sleepDurationMinutes(bedtime, wakeTime)

  const handleSave = () => {
    if (!bedtime || !wakeTime) {
      toast.error('Please add a bedtime and wake-up time.')
      return
    }
    if (sleepMins <= 0) {
      toast.error('Wake-up time should be after bedtime.')
      return
    }
    if (pendingWater !== 0) addWater(date, pendingWater)
    patchLog(date, (current) => ({
      ...current,
      sleep: { bedtime, wakeTime, quality },
      stress,
      mood,
      journal: reflection.trim(),
      checkInDone: true,
    }))
    if (!log?.checkInDone) {
      celebrate(`check-in-${date}`, 'Daily check-in complete', 'A small, kind moment for yourself today.')
    } else {
      toast.success('Check-in updated')
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="display text-2xl font-medium">Daily check-in</DialogTitle>
          <DialogDescription>
            A few gentle questions about today. Every field is optional — add what you notice.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {/* Water */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <Droplets className="size-4 text-sage-deep" /> Water today
              </Label>
              <span className="text-sm tabular-nums text-muted-foreground">
                {finalWater} / {data.profile.waterGoalMl} ml
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {[250, 500].map((amount) => (
                <Button key={amount} type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setPendingWater((value) => value + amount)}>
                  +{amount} ml
                </Button>
              ))}
              {pendingWater !== 0 && (
                <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => setPendingWater(0)}>
                  Undo added water
                </Button>
              )}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-sage transition-[width] duration-500"
                style={{ width: `${Math.min(100, (finalWater / Math.max(1, data.profile.waterGoalMl)) * 100)}%` }}
              />
            </div>
          </section>

          {/* Sleep */}
          <section className="flex flex-col gap-3 rounded-2xl bg-beige/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <Moon className="size-4 text-plum" /> Sleep
              </Label>
              <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-plum">
                {formatHoursMinutes(sleepMins)} asleep
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="checkin-bedtime" className="text-xs text-muted-foreground">
                  Bedtime
                </Label>
                <Input id="checkin-bedtime" type="time" value={bedtime} onChange={(event) => setBedtime(event.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="checkin-wake" className="text-xs text-muted-foreground">
                  Wake-up time
                </Label>
                <Input id="checkin-wake" type="time" value={wakeTime} onChange={(event) => setWakeTime(event.target.value)} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs text-muted-foreground">How rested did you feel?</span>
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
                      quality === value ? 'bg-plum text-primary-foreground' : 'bg-card text-muted-foreground hover:bg-muted',
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Stress & mood */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="flex items-center gap-1.5">
                <Wind className="size-4 text-terracotta-deep" /> Stress today
              </Label>
              <div className="flex gap-1.5" role="group" aria-label="Stress level">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={stress === value}
                    aria-label={`Stress ${value} of 5 — ${RATING_LABELS[value - 1]}`}
                    onClick={() => setStress(value)}
                    className={cn(
                      'flex h-10 flex-1 flex-col items-center justify-center rounded-xl text-xs font-medium transition-colors',
                      stress === value ? 'bg-terracotta text-white' : 'bg-muted text-muted-foreground hover:bg-beige',
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Mood</span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Mood">
                {MOODS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={mood === item.key}
                    onClick={() => setMood(item.key)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors',
                      mood === item.key
                        ? 'border-plum bg-plum text-primary-foreground'
                        : 'border-border bg-card text-foreground/75 hover:bg-muted',
                    )}
                  >
                    {mood === item.key && <Check className="size-3.5" />}
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="checkin-reflection">A line about today (optional)</Label>
            <Textarea
              id="checkin-reflection"
              rows={2}
              placeholder="What helped? What felt heavy?"
              value={reflection}
              onChange={(event) => setReflection(event.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Not now
          </Button>
          <Button type="button" onClick={handleSave}>
            Complete check-in
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
