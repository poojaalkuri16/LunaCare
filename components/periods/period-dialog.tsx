'use client'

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
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { addDaysKey, diffDays, formatMedium, todayKey } from '@/lib/date'
import { BLOOD_COLOURS, CLOT_OPTIONS, FLOW_OPTIONS } from '@/lib/health'
import { useLuna } from '@/lib/store'
import type { DateKey, FlowIntensity, PeriodRecord } from '@/lib/types'
import { cn } from '@/lib/utils'

const CRAMP_WORDS = ['None', 'Very mild', 'Mild', 'Moderate', 'Strong', 'Severe']
const PREFER_NOT = 'Prefer not to say'

function painWord(pain: number): string {
  if (pain === 0) return 'No pain'
  if (pain <= 2) return 'Mild'
  if (pain <= 4) return 'Uncomfortable'
  if (pain <= 6) return 'Moderate'
  if (pain <= 8) return 'Strong'
  return 'Intense'
}

export function PeriodDialog({
  open,
  onOpenChange,
  period,
  presetStart,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  period?: PeriodRecord | null
  presetStart?: DateKey
}) {
  const { data, addPeriod, updatePeriod } = useLuna()
  const today = todayKey()
  const [startDate, setStartDate] = useState<DateKey>(today)
  const [endDate, setEndDate] = useState('')
  const [flow, setFlow] = useState<FlowIntensity>('medium')
  const [cramps, setCramps] = useState(0)
  const [pain, setPain] = useState(0)
  const [bloodColor, setBloodColor] = useState<string>(PREFER_NOT)
  const [clots, setClots] = useState('None')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (period) {
      setStartDate(period.startDate)
      setEndDate(period.endDate ?? '')
      setFlow(period.flow)
      setCramps(period.cramps)
      setPain(period.pain)
      setBloodColor(period.bloodColor ?? PREFER_NOT)
      setClots(period.clots ?? 'None')
      setNotes(period.notes ?? '')
    } else {
      setStartDate(presetStart ?? todayKey())
      setEndDate('')
      setFlow('medium')
      setCramps(0)
      setPain(0)
      setBloodColor(PREFER_NOT)
      setClots('None')
      setNotes('')
    }
    // Only re-initialise when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, period, presetStart])

  const save = () => {
    if (!startDate) {
      setError('Please choose the first day of your period.')
      return
    }
    if (diffDays(startDate, today) > 0) {
      setError('A period start date cannot be in the future.')
      return
    }
    if (endDate) {
      if (diffDays(endDate, startDate) < 0) {
        setError('The end date should be on or after the start date.')
        return
      }
      if (diffDays(endDate, today) > 0) {
        setError('The end date cannot be in the future.')
        return
      }
    }
    const duplicate = data.periods.find((item) => item.startDate === startDate && item.id !== period?.id)
    if (duplicate) {
      setError(`A period starting on ${formatMedium(startDate)} is already logged. You can edit that one instead.`)
      return
    }
    const newEndForOverlap = endDate || addDaysKey(startDate, data.profile.periodDuration - 1)
    const overlapping = data.periods.find((item) => {
      if (item.id === period?.id) return false
      const existingEnd = item.endDate || addDaysKey(item.startDate, data.profile.periodDuration - 1)
      return item.startDate <= newEndForOverlap && existingEnd >= startDate
    })
    if (overlapping) {
      setError(`These dates overlap with the period starting ${formatMedium(overlapping.startDate)}. Please review the existing record.`)
      return
    }
    const payload = {
      startDate,
      endDate: endDate || undefined,
      flow,
      cramps,
      pain,
      bloodColor: bloodColor === PREFER_NOT ? undefined : bloodColor,
      clots: clots === 'None' ? undefined : clots,
      notes: notes.trim() || undefined,
    }
    if (period) {
      updatePeriod(period.id, payload)
      toast.success('Period updated', { description: 'Your cycle predictions were recalculated.' })
    } else {
      addPeriod(payload)
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="display text-2xl font-medium">{period ? 'Edit period' : 'Log a period'}</DialogTitle>
          <DialogDescription>
            Only log a period once it has actually started — LunaCare never assumes one. Your cycle length and next
            prediction update automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="period-start">First day</Label>
              <Input
                id="period-start"
                type="date"
                max={today}
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="bg-card"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="period-end">
                Last day <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="period-end"
                type="date"
                min={startDate}
                max={today}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="bg-card"
              />
              <span className="text-xs text-muted-foreground">Leave blank if it is still ongoing.</span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Flow intensity</span>
            <div className="flex gap-1.5" role="group" aria-label="Flow intensity">
              {FLOW_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={flow === option.key}
                  onClick={() => setFlow(option.key)}
                  className={cn(
                    'h-10 flex-1 rounded-full border text-sm font-medium transition-colors',
                    flow === option.key
                      ? 'border-terracotta bg-terracotta text-white'
                      : 'border-border bg-card text-foreground/75 hover:bg-muted',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">
                Cramps <span className="font-normal text-muted-foreground">· {CRAMP_WORDS[cramps]}</span>
              </span>
              <div className="flex gap-1.5" role="group" aria-label="Cramps severity">
                {[0, 1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={cramps === value}
                    aria-label={`${value} of 5 — ${CRAMP_WORDS[value]}`}
                    onClick={() => setCramps(value)}
                    className={cn(
                      'h-9 flex-1 rounded-full text-sm font-medium transition-colors',
                      cramps === value ? 'bg-plum text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-beige',
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">
                Pain level <span className="font-normal text-muted-foreground">· {pain}/10 {painWord(pain)}</span>
              </span>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={pain}
                onChange={(event) => setPain(Number(event.target.value))}
                aria-label="Pain level from 0 to 10"
                className="mt-2 h-2 w-full cursor-pointer accent-[var(--plum)]"
              />
              <div className="flex justify-between text-[0.65rem] text-muted-foreground" aria-hidden="true">
                <span>0</span>
                <span>5</span>
                <span>10</span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="period-colour">Blood colour (optional)</Label>
              <Select value={bloodColor} onValueChange={(value) => setBloodColor(String(value))}>
                <SelectTrigger id="period-colour" className="w-full bg-card">
                  <SelectValue placeholder="Choose" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {[...BLOOD_COLOURS, PREFER_NOT].map((colour) => (
                      <SelectItem key={colour} value={colour}>
                        {colour}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="period-clots">Clots (optional)</Label>
              <Select value={clots} onValueChange={(value) => setClots(String(value))}>
                <SelectTrigger id="period-clots" className="w-full bg-card">
                  <SelectValue placeholder="Choose" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {CLOT_OPTIONS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="period-notes">Notes</Label>
            <Textarea
              id="period-notes"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Anything you want to remember about this period…"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-terracotta-soft px-3.5 py-2.5 text-sm text-terracotta-deep">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={save}>
            {period ? 'Save changes' : 'Log period'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
