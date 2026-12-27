'use client'

import { Check, Flame, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Chip, EmptyState } from '@/components/common'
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
import { dayOfMonth, lastNDays, todayKey, weekdayNarrow } from '@/lib/date'
import { getHabitOverview, getHabitStats } from '@/lib/health'
import { useLuna } from '@/lib/store'
import type { HabitDef } from '@/lib/types'
import { cn } from '@/lib/utils'

const GOAL_ITEMS = Object.fromEntries(['1', '2', '3', '4', '5', '6', '7'].map((value) => [value, `${value} day${value === '1' ? '' : 's'} a week`]))

export function HabitsCard() {
  const { data, toggleHabit, addHabit, deleteHabit } = useLuna()
  const today = todayKey()
  const days = useMemo(() => lastNDays(7, today), [today])
  const overview = getHabitOverview(data, today)
  const statsById = useMemo(
    () => new Map(data.habits.map((habit) => [habit.id, getHabitStats(data, habit, today)])),
    [data, today],
  )
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('5')
  const [habitToDelete, setHabitToDelete] = useState<HabitDef | null>(null)

  const handleAdd = () => {
    if (!name.trim()) {
      toast.error('Give your habit a short, kind name.')
      return
    }
    addHabit(name, Number(goal))
    toast.success('Habit added', { description: 'It will appear in today’s list and your weekly grid.' })
    setName('')
  }

  const completedToday = overview.todayDone
  const total = overview.total
  const hour = new Date().getHours()
  const encouragement =
    total === 0
      ? 'Add a habit or two whenever you are ready.'
      : completedToday === total
        ? 'Every habit marked today — your garden is glowing. Enjoy it, no pressure to repeat it tomorrow.'
        : completedToday === 0
          ? hour < 12
            ? 'A fresh day. Pick the one habit that feels easiest.'
            : 'Rest days are not failures. Choose one small thing if it feels good.'
          : `${completedToday} of ${total} marked today. Keep going gently — rest days are part of the plan.`

  return (
    <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Gentle habits</p>
          <CardTitle className="display mt-1 text-2xl font-medium sm:text-3xl">Small care, repeated kindly</CardTitle>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Tick what you did today — not to keep score, but to notice. Missing a habit has no penalty here.
          </p>
        </div>
        <Chip tone="sage">
          <Sparkles className="size-3" /> {completedToday}/{total} today
        </Chip>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Today', value: `${completedToday} of ${total}`, note: total ? `${Math.round((completedToday / total) * 100)}% complete` : 'No habits yet' },
            { label: 'Weekly completion', value: `${overview.weekAvgPercent}%`, note: 'Average across habits' },
            { label: 'Monthly consistency', value: `${overview.monthAvgPercent}%`, note: 'Last 30 days' },
            { label: 'Longest streak', value: `${overview.bestStreak} day${overview.bestStreak === 1 ? '' : 's'}`, note: 'Built one day at a time' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-beige/55 p-4">
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="display mt-1 text-2xl">{stat.value}</p>
              <p className="mt-0.5 text-[0.7rem] text-muted-foreground">{stat.note}</p>
            </div>
          ))}
        </div>

        {data.habits.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No habits yet"
            description="Habits are simply small promises to yourself. Add one below — five days a week is plenty."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {data.habits.map((habit) => {
              const done = Boolean(data.logs[today]?.habits?.[habit.id])
              const stats = statsById.get(habit.id)
              if (!stats) return null
              const goalPct = Math.min(100, (stats.weekDone / Math.max(1, habit.weeklyGoal)) * 100)
              return (
                <li
                  key={habit.id}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors sm:gap-4',
                    done ? 'border-sage/40 bg-sage-soft/45' : 'border-border/70 bg-card',
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={done}
                    aria-label={`${done ? 'Unmark' : 'Mark'} ${habit.name} for today`}
                    onClick={() => toggleHabit(today, habit.id)}
                    className={cn(
                      'grid size-10 shrink-0 place-items-center rounded-full border transition-all',
                      done ? 'border-sage bg-sage text-white' : 'border-border bg-muted/60 text-transparent hover:border-sage/60 hover:bg-sage-soft/60',
                    )}
                  >
                    <Check className="size-5" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-sm font-medium">{habit.name}</p>
                      {stats.goalMet && <Chip tone="sage">Weekly goal met</Chip>}
                      {stats.currentStreak >= 2 && (
                        <Chip tone="terracotta">
                          <Flame className="size-3" /> {stats.currentStreak}-day streak
                        </Chip>
                      )}
                    </div>
                    {habit.description && <p className="mt-0.5 text-xs text-muted-foreground">{habit.description}</p>}
                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted sm:w-40">
                        <div className="h-full rounded-full bg-sage transition-[width] duration-500" style={{ width: `${goalPct}%` }} />
                      </div>
                      <span className="text-[0.7rem] tabular-nums text-muted-foreground">
                        {stats.weekDone} of {habit.weeklyGoal} days this week
                      </span>
                    </div>
                  </div>

                  {habit.custom && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete habit ${habit.name}`}
                      onClick={() => setHabitToDelete(habit)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {/* Add custom habit */}
        <div className="rounded-2xl border border-border/70 bg-beige/40 p-4">
          <p className="text-sm font-medium">Add your own gentle habit</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="habit-name" className="text-xs text-muted-foreground">
                Habit name
              </Label>
              <Input
                id="habit-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) handleAdd()
                }}
                placeholder="e.g. 10 minutes of stretching"
                maxLength={60}
                className="bg-card"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="habit-goal" className="text-xs text-muted-foreground">
                Weekly goal
              </Label>
              <Select items={GOAL_ITEMS} value={goal} onValueChange={(value) => setGoal(String(value))}>
                <SelectTrigger id="habit-goal" className="w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {['1', '2', '3', '4', '5', '6', '7'].map((value) => (
                      <SelectItem key={value} value={value}>
                        {value} day{value === '1' ? '' : 's'} a week
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <Button className="rounded-full sm:mb-0.5" onClick={handleAdd}>
              <Plus data-icon="inline-start" />
              Add habit
            </Button>
          </div>
        </div>

        {/* Weekly grid */}
        {data.habits.length > 0 && (
          <div>
            <p className="text-sm font-medium">This week&apos;s rhythm</p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[32rem] border-separate border-spacing-y-1 text-sm">
                <thead>
                  <tr>
                    <th scope="col" className="pb-1 text-left text-xs font-medium text-muted-foreground">
                      Habit
                    </th>
                    {days.map((day) => (
                      <th key={day} scope="col" className="w-11 pb-1 text-center text-xs font-medium text-muted-foreground">
                        <span className="block">{weekdayNarrow(day)}</span>
                        <span className="block text-[0.65rem] font-normal tabular-nums">{dayOfMonth(day)}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.habits.map((habit) => (
                    <tr key={habit.id}>
                      <th scope="row" className="max-w-[11rem] truncate pr-3 text-left text-xs font-normal text-foreground/80">
                        {habit.name}
                      </th>
                      {days.map((day) => {
                        const done = Boolean(data.logs[day]?.habits?.[habit.id])
                        return (
                          <td key={day} className="text-center">
                            <span
                              className={cn(
                                'inline-grid size-6 place-items-center rounded-full',
                                done ? 'bg-sage text-white' : 'bg-muted',
                              )}
                              aria-label={`${habit.name} on ${day}: ${done ? 'done' : 'not marked'}`}
                            >
                              {done && <Check className="size-3.5" />}
                            </span>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="rounded-2xl bg-sage-soft/50 px-4 py-3 text-sm leading-relaxed text-sage-deep">{encouragement}</p>
      </CardContent>

      <AlertDialog open={Boolean(habitToDelete)} onOpenChange={(open) => !open && setHabitToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this custom habit?</AlertDialogTitle>
            <AlertDialogDescription>
              {habitToDelete
                ? `“${habitToDelete.name}” will be removed from your habit list and weekly grid. Your past daily notes stay as they are.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (habitToDelete) {
                  deleteHabit(habitToDelete.id)
                  toast.success('Habit removed', { description: habitToDelete.name })
                }
                setHabitToDelete(null)
              }}
            >
              Delete habit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
