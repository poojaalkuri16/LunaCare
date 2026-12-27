import { addDaysKey, diffDays, formatShort, lastNDays, sleepDurationMinutes, todayKey, weekdayNarrow } from './date.ts'
import {
  getDailyFoodScore,
  hasCompleteNutritionData,
  hasKnownNutritionField,
  mealsForDate,
  rateMeal,
  sumNutrition,
} from './nutrition.ts'
import type {
  ActivityType,
  DailyLog,
  DateKey,
  FlowIntensity,
  HabitDef,
  LunaData,
  Meal,
  MoodKey,
  PeriodRecord,
  SymptomKey,
} from './types'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

// ---------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------

export const SYMPTOMS: { key: SymptomKey; label: string; group: 'Skin & hair' | 'Energy & mood' | 'Cycle & body'; hint: string }[] = [
  { key: 'acne', label: 'Acne', group: 'Skin & hair', hint: 'Breakouts or bumps' },
  { key: 'hairFall', label: 'Hair fall', group: 'Skin & hair', hint: 'More shedding than usual' },
  { key: 'facialHair', label: 'Facial hair growth', group: 'Skin & hair', hint: 'Chin, lip or jawline' },
  { key: 'bodyHair', label: 'Body hair growth', group: 'Skin & hair', hint: 'Coarser or new growth' },
  { key: 'bloating', label: 'Bloating', group: 'Cycle & body', hint: 'Fullness or tightness' },
  { key: 'fatigue', label: 'Fatigue', group: 'Energy & mood', hint: 'Tired beyond usual' },
  { key: 'sugarCravings', label: 'Sugar cravings', group: 'Energy & mood', hint: 'Strong pull for sweets' },
  { key: 'moodChanges', label: 'Mood changes', group: 'Energy & mood', hint: 'Shift in how you feel' },
  { key: 'headaches', label: 'Headaches', group: 'Energy & mood', hint: 'Tension or migraine' },
  { key: 'cramps', label: 'Cramps', group: 'Cycle & body', hint: 'Period or pelvic cramps' },
  { key: 'breastTenderness', label: 'Breast tenderness', group: 'Cycle & body', hint: 'Soreness or heaviness' },
  { key: 'skinChanges', label: 'Skin changes', group: 'Skin & hair', hint: 'Oiliness, dryness or texture' },
]

export function symptomLabel(key: SymptomKey): string {
  return SYMPTOMS.find((s) => s.key === key)?.label ?? key
}

export const SEVERITY_WORDS = ['None', 'Very mild', 'Mild', 'Moderate', 'Noticeable', 'Strong'] as const

export const MOODS: { key: MoodKey; label: string }[] = [
  { key: 'calm', label: 'Calm' },
  { key: 'happy', label: 'Happy' },
  { key: 'hopeful', label: 'Hopeful' },
  { key: 'tired', label: 'Tired' },
  { key: 'anxious', label: 'Anxious' },
  { key: 'irritable', label: 'Irritable' },
  { key: 'low', label: 'Low' },
]

export function moodLabel(key?: MoodKey): string {
  return MOODS.find((m) => m.key === key)?.label ?? ''
}

export const ACTIVITY_TYPES: { key: ActivityType; label: string }[] = [
  { key: 'walking', label: 'Walking' },
  { key: 'strength', label: 'Strength training' },
  { key: 'yoga', label: 'Yoga' },
  { key: 'cycling', label: 'Cycling' },
  { key: 'other', label: 'Other' },
]

export const FLOW_OPTIONS: { key: FlowIntensity; label: string }[] = [
  { key: 'light', label: 'Light' },
  { key: 'medium', label: 'Medium' },
  { key: 'heavy', label: 'Heavy' },
]

export const BLOOD_COLOURS = ['Bright red', 'Dark red', 'Pinkish', 'Brownish'] as const
export const CLOT_OPTIONS = ['None', 'Small', 'Noticeable'] as const

export const HABIT_SUGGESTIONS: { id: string; name: string; description: string; weeklyGoal: number }[] = [
  { id: 'protein-breakfast', name: 'Protein-rich breakfast', description: 'Eggs, dal, chilla or curd to start steady', weeklyGoal: 5 },
  { id: 'veg-meals', name: 'Vegetables with meals', description: 'A little colour on lunch or dinner', weeklyGoal: 6 },
  { id: 'whole-fruit', name: 'Whole fruit', description: 'One or two servings of whole fruit', weeklyGoal: 5 },
  { id: 'fibre-food', name: 'Fibre-rich food', description: 'Dal, millets, chana or a vegetable', weeklyGoal: 5 },
  { id: 'water', name: 'Adequate water', description: 'Reach your gentle hydration goal', weeklyGoal: 6 },
  { id: 'activity', name: 'Physical activity', description: 'Movement you enjoy, however small', weeklyGoal: 4 },
  { id: 'walk-after-meals', name: 'Walk after meals', description: 'A short 10-minute stroll', weeklyGoal: 4 },
  { id: 'consistent-sleep', name: 'Consistent sleep', description: 'A similar bedtime and wake time', weeklyGoal: 5 },
  { id: 'symptom-checkin', name: 'Symptom check-in', description: 'Notice how your body feels today', weeklyGoal: 5 },
  { id: 'meal-logging', name: 'Meal logging', description: 'Write down at least a couple of meals', weeklyGoal: 5 },
]

// ---------------------------------------------------------------------------
// Cycle calculations
// ---------------------------------------------------------------------------

export type CyclePhaseKey = 'menstrual' | 'follicular' | 'ovulation' | 'luteal'

export const PHASE_META: Record<
  CyclePhaseKey,
  { label: string; short: string; moon: string; description: string; colour: string }
> = {
  menstrual: {
    label: 'Menstrual phase',
    short: 'Menstrual',
    moon: 'New moon',
    description: 'Bleeding days. Energy often runs lower — rest, warmth and iron-rich food are kind companions.',
    colour: 'var(--terracotta)',
  },
  follicular: {
    label: 'Follicular phase',
    short: 'Follicular',
    moon: 'Waxing crescent',
    description: 'After bleeding and before ovulation. Energy often begins to rise and the body is building up.',
    colour: 'var(--sage)',
  },
  ovulation: {
    label: 'Estimated ovulation window',
    short: 'Ovulation window',
    moon: 'Full moon',
    description: 'An estimate around the middle of the cycle. Calendar maths cannot confirm ovulation, especially with irregular cycles.',
    colour: 'var(--lavender)',
  },
  luteal: {
    label: 'Luteal phase',
    short: 'Luteal',
    moon: 'Waning moon',
    description: 'After the ovulation window, before the next period. Cravings, mood shifts, bloating or acne can show up here.',
    colour: 'var(--plum)',
  },
}

export function phaseForCycleDay(cycleDay: number, cycleLength: number, periodDuration: number): CyclePhaseKey {
  const len = Math.max(cycleLength, 20)
  const ovulationDay = Math.max(len - 14, 8)
  if (cycleDay <= periodDuration) return 'menstrual'
  if (cycleDay >= ovulationDay - 1 && cycleDay <= ovulationDay + 1) return 'ovulation'
  if (cycleDay < ovulationDay - 1) return 'follicular'
  return 'luteal'
}

export interface CycleHistoryRow {
  id: string
  startDate: DateKey
  endDate?: DateKey
  duration: number
  length?: number
  delayedDays?: number
  ongoing: boolean
}

export interface CycleHistory {
  rows: CycleHistoryRow[]
  lengths: number[]
  average: number | null
  shortest: number | null
  longest: number | null
  variability: number | null
  avgDuration: number | null
  delayedCount: number
}

export function getCycleHistory(
  periods: PeriodRecord[],
  avgCycleLength: number,
  periodDuration: number,
  today: DateKey = todayKey(),
): CycleHistory {
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const rows: CycleHistoryRow[] = sorted.map((period, index) => {
    const next = sorted[index + 1]
    const duration = period.endDate ? Math.max(1, diffDays(period.endDate, period.startDate) + 1) : periodDuration
    const length = next ? diffDays(next.startDate, period.startDate) : undefined
    const delayedDays = length !== undefined ? Math.max(0, length - avgCycleLength) : undefined
    return {
      id: period.id,
      startDate: period.startDate,
      endDate: period.endDate,
      duration,
      length,
      delayedDays,
      ongoing: index === sorted.length - 1 && diffDays(today, period.startDate) < Math.max(avgCycleLength, 1),
    }
  })
  const lengths = rows.map((r) => r.length).filter((v): v is number => typeof v === 'number' && v > 0)
  const durations = rows.map((r) => r.duration).filter((v) => v > 0)
  const average = lengths.length ? round1(lengths.reduce((a, b) => a + b, 0) / lengths.length) : null
  const shortest = lengths.length ? Math.min(...lengths) : null
  const longest = lengths.length ? Math.max(...lengths) : null
  const variability = shortest !== null && longest !== null ? longest - shortest : null
  const avgDuration = durations.length ? round1(durations.reduce((a, b) => a + b, 0) / durations.length) : null
  const delayedCount = rows.filter((r) => (r.delayedDays ?? 0) > 0).length
  return { rows, lengths, average, shortest, longest, variability, avgDuration, delayedCount }
}

/** Average of the most recent `count` completed cycle lengths (for "calculate from 3-6 cycles"). */
export function averageFromRecentCycles(periods: PeriodRecord[], count: number): number | null {
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const lengths: number[] = []
  for (let i = 1; i < sorted.length; i++) {
    const len = diffDays(sorted[i].startDate, sorted[i - 1].startDate)
    if (len >= 15 && len <= 120) lengths.push(len)
  }
  const recent = lengths.slice(-clamp(count, 2, 12))
  if (!recent.length) return null
  return Math.round(recent.reduce((a, b) => a + b, 0) / recent.length)
}

export interface CycleInfo {
  hasData: boolean
  lastPeriod?: PeriodRecord
  lastStart?: DateKey
  cycleDay?: number
  avgCycleLength: number
  periodDuration: number
  nextExpected?: DateKey
  daysRemaining?: number
  daysDelayed?: number
  overdue: boolean
  onPeriod: boolean
  phase?: CyclePhaseKey
  phaseDay?: number
  actualDays: DateKey[]
  predictedDays: DateKey[]
  history: CycleHistory
}

export function getCycleInfo(data: LunaData, today: DateKey = todayKey()): CycleInfo {
  const avg = clamp(Math.round(data.profile.avgCycleLength) || 30, 20, 90)
  const dur = clamp(Math.round(data.profile.periodDuration) || 5, 1, 14)
  const sorted = [...data.periods].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const history = getCycleHistory(sorted, avg, dur, today)

  const actualDays: DateKey[] = []
  for (const period of sorted) {
    const end = period.endDate ?? addDaysKey(period.startDate, dur - 1)
    const total = clamp(diffDays(end, period.startDate) + 1, 1, 30)
    for (let i = 0; i < total; i++) actualDays.push(addDaysKey(period.startDate, i))
  }

  if (!sorted.length) {
    return {
      hasData: false,
      avgCycleLength: avg,
      periodDuration: dur,
      overdue: false,
      onPeriod: false,
      actualDays: [],
      predictedDays: [],
      history,
    }
  }

  const last = sorted[sorted.length - 1]
  const cycleDay = Math.max(1, diffDays(today, last.startDate) + 1)
  const nextExpected = addDaysKey(last.startDate, avg)
  const delta = diffDays(today, nextExpected)
  const overdue = delta > 0
  const daysDelayed = overdue ? delta : undefined
  const daysRemaining = delta < 0 ? -delta : delta === 0 ? 0 : undefined
  const periodEnd = last.endDate ?? addDaysKey(last.startDate, dur - 1)
  const onPeriod = diffDays(today, last.startDate) >= 0 && diffDays(periodEnd, today) >= 0
  const phase = phaseForCycleDay(cycleDay, avg, dur)

  const predictedDays: DateKey[] = []
  for (let i = 1; i <= 3; i++) {
    const start = addDaysKey(last.startDate, avg * i)
    for (let d = 0; d < dur; d++) predictedDays.push(addDaysKey(start, d))
  }

  return {
    hasData: true,
    lastPeriod: last,
    lastStart: last.startDate,
    cycleDay,
    avgCycleLength: avg,
    periodDuration: dur,
    nextExpected,
    daysRemaining,
    daysDelayed,
    overdue,
    onPeriod,
    phase,
    phaseDay: cycleDay,
    actualDays,
    predictedDays,
    history,
  }
}

export function getPhaseForDate(
  date: DateKey,
  periods: PeriodRecord[],
  avgCycleLength: number,
  periodDuration: number,
): { phase: CyclePhaseKey; cycleDay: number } | null {
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate))
  let latest: PeriodRecord | undefined
  for (const p of sorted) {
    if (diffDays(date, p.startDate) >= 0) latest = p
  }
  if (!latest) return null
  const cycleDay = diffDays(date, latest.startDate) + 1
  return { phase: phaseForCycleDay(cycleDay, avgCycleLength, periodDuration), cycleDay }
}

// ---------------------------------------------------------------------------
// Daily wellness score
// ---------------------------------------------------------------------------

export interface WellnessItem {
  key: 'nutrition' | 'hydration' | 'movement' | 'sleep' | 'habits'
  label: string
  score: number | null
  weight: number
  detail: string
}

export interface WellnessResult {
  score: number
  provisional: boolean
  rating: string
  ratingNote: string
  items: WellnessItem[]
  missing: string[]
  hasAny: boolean
}

export function wellnessRating(score: number): { label: string; note: string } {
  if (score >= 90) return { label: 'Excellent consistency', note: 'Your gentle habits are adding up beautifully.' }
  if (score >= 75) return { label: 'Good progress', note: 'Steady, kind care — keep going at your pace.' }
  if (score >= 50) return { label: 'Room to improve', note: 'A little care in one or two areas will lift this.' }
  return { label: "Let's start gently", note: 'No pressure. One small log is a lovely beginning.' }
}

export function getDailyWellness(data: LunaData, dateKey: DateKey = todayKey()): WellnessResult {
  const food = getDailyFoodScore(data, dateKey)
  const log = data.logs[dateKey]
  const profile = data.profile
  const items: WellnessItem[] = []

  // Nutrition — 30. Hydration is scored separately below, so remove its
  // contribution here to avoid counting the same water log twice.
  const nutritionParts = food.parts.filter((part) => part.key !== 'hydration')
  const nutritionAvailableWeight = nutritionParts.reduce((sum, part) => sum + part.max, 0)
  const nutritionOnlyScore = nutritionAvailableWeight > 0
    ? Math.round(nutritionParts.reduce((sum, part) => sum + (part.score / part.max) * 100 * part.max, 0) / nutritionAvailableWeight)
    : 0
  items.push({
    key: 'nutrition',
    label: 'Nutrition',
    weight: 30,
    score: food.hasData ? clamp(nutritionOnlyScore, 0, 100) : null,
    detail: food.hasData ? `Nutrition balance ${nutritionOnlyScore}/100${food.provisional ? ' · provisional' : ''}` : 'No meals logged yet',
  })

  // Hydration — 10
  const water = log?.waterMl ?? 0
  items.push({
    key: 'hydration',
    label: 'Hydration',
    weight: 10,
    score: water > 0 ? Math.round(clamp(water / Math.max(1, profile.waterGoalMl), 0, 1) * 100) : null,
    detail: water > 0 ? `${water}ml of ${profile.waterGoalMl}ml` : 'No water logged yet',
  })

  // Movement — 20
  const activities = log?.activities ?? []
  const minutes = activities.reduce((sum, a) => sum + (a.minutes || 0), 0)
  const steps = activities.reduce((sum, a) => sum + (a.steps || 0), 0)
  const hasMovement = activities.length > 0
  const movementScore = hasMovement
    ? Math.round(
        clamp(minutes / Math.max(1, profile.activityTargetMins), 0, 1) * 65 +
          clamp(steps / Math.max(1, profile.stepTarget), 0, 1) * 35,
      )
    : null
  items.push({
    key: 'movement',
    label: 'Movement',
    weight: 20,
    score: movementScore,
    detail: hasMovement ? `${minutes} min${steps ? ` · ${steps.toLocaleString('en-IN')} steps` : ''}` : 'No activity logged yet',
  })

  // Sleep — 20
  let sleepScore: number | null = null
  let sleepDetail = 'No sleep logged yet'
  if (log?.sleep) {
    const minutesAsleep = sleepDurationMinutes(log.sleep.bedtime, log.sleep.wakeTime)
    const hours = minutesAsleep / 60
    const durationScore = clamp(100 - Math.abs(hours - profile.sleepTargetHrs) * 14, 30, 100)
    const qualityScore = clamp(log.sleep.quality, 1, 5) * 20
    sleepScore = Math.round(durationScore * 0.55 + qualityScore * 0.45)
    sleepDetail = `${round1(hours)}h · quality ${log.sleep.quality}/5`
  }
  items.push({ key: 'sleep', label: 'Sleep', weight: 20, score: sleepScore, detail: sleepDetail })

  // Habits — 20
  const activeHabits = data.habits
  const completed = activeHabits.filter((h) => log?.habits?.[h.id]).length
  const habitScore =
    activeHabits.length > 0 && (completed > 0 || log?.checkInDone)
      ? Math.round((completed / activeHabits.length) * 100)
      : null
  items.push({
    key: 'habits',
    label: 'Habit consistency',
    weight: 20,
    score: habitScore,
    detail: habitScore === null ? 'No habits marked yet' : `${completed} of ${activeHabits.length} habits today`,
  })

  const available = items.filter((i) => i.score !== null) as (WellnessItem & { score: number })[]
  const missing = [
    ...items.filter((i) => i.score === null).map((i) => i.label),
    ...(food.provisional ? food.missing.filter((item) => item !== 'Water intake') : []),
  ]
  const hasAny = available.length > 0
  const totalWeight = available.reduce((sum, i) => sum + i.weight, 0)
  const score = hasAny
    ? Math.round(available.reduce((sum, i) => sum + i.score * i.weight, 0) / Math.max(1, totalWeight))
    : 0
  const rating = wellnessRating(score)

  return {
    score,
    provisional: hasAny && (missing.length > 0 || food.provisional),
    rating: rating.label,
    ratingNote: rating.note,
    items,
    missing,
    hasAny,
  }
}

// ---------------------------------------------------------------------------
// Wellness garden
// ---------------------------------------------------------------------------

export interface GardenState {
  stage: number // 0-5
  leaves: number
  flowers: number
  buds: number
  branches: number
  fireflies: number
  hasData: boolean
  label: string
  hint: string
  signals: { hydration: number; nutrition: number; movement: number; sleep: number; habits: number }
}

export function getGardenState(data: LunaData, dateKey: DateKey = todayKey()): GardenState {
  const log = data.logs[dateKey]
  const meals = mealsForDate(data, dateKey)
  const food = getDailyFoodScore(data, dateKey)
  const profile = data.profile
  const habitsDone = data.habits.filter((h) => log?.habits?.[h.id]).length
  const hasData =
    meals.length > 0 ||
    (log?.waterMl ?? 0) > 0 ||
    (log?.activities?.length ?? 0) > 0 ||
    Boolean(log?.sleep) ||
    habitsDone > 0 ||
    Boolean(log?.checkInDone)

  const hydration = clamp((log?.waterMl ?? 0) / Math.max(1, profile.waterGoalMl), 0, 1)
  const gardenNutritionParts = food.parts.filter((part) => part.key !== 'hydration')
  const gardenNutritionMax = gardenNutritionParts.reduce((sum, part) => sum + part.max, 0)
  const gardenNutritionScore = gardenNutritionMax > 0
    ? gardenNutritionParts.reduce((sum, part) => sum + part.score, 0) / gardenNutritionMax * 100
    : 0
  const nutrition = meals.length ? clamp(gardenNutritionScore / 85, 0, 1) : 0
  const activityMinutes = (log?.activities ?? []).reduce((sum, a) => sum + a.minutes, 0)
  const movement = clamp(activityMinutes / Math.max(1, profile.activityTargetMins), 0, 1)
  let sleep = 0
  if (log?.sleep) {
    const hours = sleepDurationMinutes(log.sleep.bedtime, log.sleep.wakeTime) / 60
    const closeness = clamp(1 - Math.abs(hours - profile.sleepTargetHrs) / 2.5, 0, 1)
    sleep = closeness * (0.7 + 0.3 * clamp(log.sleep.quality / 5, 0, 1))
  }
  const habits = clamp(habitsDone / Math.max(3, Math.min(data.habits.length || 3, 6)), 0, 1)

  const overall = 0.28 * habits + 0.2 * hydration + 0.22 * nutrition + 0.15 * movement + 0.15 * sleep
  const balancedMeals = meals.filter((m) => rateMeal(m).score >= 7.5).length
  const flowers = Math.min(3, balancedMeals)
  const buds = Math.min(3, Math.max(0, meals.length - flowers))
  const leaves = meals.length > 0 ? 7 : hasData ? 3 + Math.round(hydration * 3) : 0

  const labels = ['A seed is resting', 'A small sprout', 'Growing steadily', 'Leaves unfolding', 'In bloom', 'Flourishing']
  const stage = hasData ? clamp(Math.ceil(overall * 5), 1, 5) : 0

  let hint = 'Log a meal or a glass of water to wake your garden.'
  if (hasData) {
    if (hydration < 0.6) hint = 'A few more glasses of water help the leaves open.'
    else if (meals.length === 0) hint = 'A balanced meal will encourage a flower bud.'
    else if (balancedMeals === 0) hint = 'A meal with protein and vegetables brings a flower.'
    else if (movement === 0) hint = 'A short walk adds a new branch.'
    else if (sleep < 0.6) hint = 'A calm, consistent sleep time helps the garden glow.'
    else if (habitsDone < Math.min(4, data.habits.length)) hint = 'One more gentle habit and the garden flourishes.'
    else hint = 'Your garden is thriving today — enjoy it.'
  }

  return {
    stage,
    leaves,
    flowers,
    buds,
    branches: movement > 0 ? 1 + Math.round(movement * 2) : 0,
    fireflies: hasData ? (sleep >= 0.7 ? 2 : sleep >= 0.4 ? 1 : 0) : 0,
    hasData,
    label: labels[stage],
    hint,
    signals: { hydration, nutrition, movement, sleep, habits },
  }
}

// ---------------------------------------------------------------------------
// Habit statistics
// ---------------------------------------------------------------------------

export interface HabitStats {
  habitId: string
  todayDone: boolean
  weekDone: number
  weekPercent: number
  monthPercent: number
  longestStreak: number
  currentStreak: number
  goalMet: boolean
}

export function getHabitStats(data: LunaData, habit: HabitDef, today: DateKey = todayKey()): HabitStats {
  const done = (key: DateKey) => Boolean(data.logs[key]?.habits?.[habit.id])
  const week = lastNDays(7, today)
  const month = lastNDays(30, today)
  const weekDone = week.filter(done).length
  const monthDone = month.filter(done).length

  // Longest streak across all logged days
  const allDates = Object.keys(data.logs)
    .filter((k) => done(k))
    .sort()
  let longestStreak = 0
  let run = 0
  let prev: DateKey | null = null
  for (const key of allDates) {
    if (prev && diffDays(key, prev) === 1) run += 1
    else run = 1
    longestStreak = Math.max(longestStreak, run)
    prev = key
  }

  // Current streak counting back from today (or yesterday if today is not done yet)
  let currentStreak = 0
  let cursor = done(today) ? today : addDaysKey(today, -1)
  while (done(cursor)) {
    currentStreak += 1
    cursor = addDaysKey(cursor, -1)
  }

  return {
    habitId: habit.id,
    todayDone: done(today),
    weekDone,
    weekPercent: Math.round((weekDone / 7) * 100),
    monthPercent: Math.round((monthDone / 30) * 100),
    longestStreak,
    currentStreak,
    goalMet: weekDone >= habit.weeklyGoal,
  }
}

export interface HabitOverview {
  total: number
  todayDone: number
  weekAvgPercent: number
  monthAvgPercent: number
  bestStreak: number
  goalDays: number
}

export function getHabitOverview(data: LunaData, today: DateKey = todayKey()): HabitOverview {
  if (!data.habits.length) {
    return { total: 0, todayDone: 0, weekAvgPercent: 0, monthAvgPercent: 0, bestStreak: 0, goalDays: 0 }
  }
  const stats = data.habits.map((h) => getHabitStats(data, h, today))
  return {
    total: data.habits.length,
    todayDone: stats.filter((s) => s.todayDone).length,
    weekAvgPercent: Math.round(stats.reduce((sum, s) => sum + s.weekPercent, 0) / stats.length),
    monthAvgPercent: Math.round(stats.reduce((sum, s) => sum + s.monthPercent, 0) / stats.length),
    bestStreak: Math.max(...stats.map((s) => s.longestStreak)),
    goalDays: stats.filter((s) => s.goalMet).length,
  }
}

// ---------------------------------------------------------------------------
// Symptom helpers
// ---------------------------------------------------------------------------

export function getSymptomTotal(log?: DailyLog): number {
  if (!log) return 0
  return Object.values(log.symptoms ?? {}).reduce((sum, v) => sum + (v ?? 0), 0)
}

export function getLoggedSymptoms(log?: DailyLog): { key: SymptomKey; label: string; severity: number }[] {
  if (!log?.symptoms) return []
  return SYMPTOMS.filter((s) => (log.symptoms[s.key] ?? 0) > 0)
    .map((s) => ({ key: s.key, label: s.label, severity: log.symptoms[s.key] ?? 0 }))
    .sort((a, b) => b.severity - a.severity)
}

export function hasSymptomData(log?: DailyLog): boolean {
  return Boolean(log?.symptoms && Object.keys(log.symptoms).length > 0)
}

export function getSymptomAverages(data: LunaData, days: DateKey[]): { key: SymptomKey; label: string; avg: number; days: number }[] {
  return SYMPTOMS.map((s) => {
    const values: number[] = []
    for (const day of days) {
      const value = data.logs[day]?.symptoms?.[s.key]
      if (typeof value === 'number') values.push(value)
    }
    return {
      key: s.key,
      label: s.label,
      avg: values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : 0,
      days: values.length,
    }
  }).filter((s) => s.days > 0)
}

// ---------------------------------------------------------------------------
// Weekly summary & report
// ---------------------------------------------------------------------------

export interface WeekSummary {
  start: DateKey
  end: DateKey
  days: DateKey[]
  mealsLoggedDays: number
  mealsCount: number
  avgFoodScore: number | null
  avgMealRating: number | null
  avgProtein: number | null
  avgFibre: number | null
  avgCalories: number | null
  avgWater: number | null
  waterLoggedDays: number
  avgSleepHrs: number | null
  avgSleepQuality: number | null
  sleepDays: number
  activityMins: number
  activityDays: number
  avgSteps: number | null
  avgStress: number | null
  stressDays: number
  habitConsistency: number | null
  habitDays: number
  checkInDays: number
  avgWellness: number | null
  symptoms: { key: SymptomKey; label: string; avg: number; days: number }[]
  symptomAvg: number | null
  symptomDaysLogged: number
  cycle: CycleInfo
  missing: string[]
}

export function getWeekSummary(data: LunaData, endKey: DateKey = todayKey()): WeekSummary {
  const days = lastNDays(7, endKey)
  const allMeals: Meal[] = []
  let mealsLoggedDays = 0
  let foodScoreSum = 0
  let foodScoreDays = 0
  let proteinSum = 0
  let fibreSum = 0
  let calorieSum = 0
  let nutritionDays = 0
  let waterSum = 0
  let waterDays = 0
  let sleepHoursSum = 0
  let sleepQualitySum = 0
  let sleepDays = 0
  let activityMins = 0
  let activityDays = 0
  let stepsSum = 0
  let stressSum = 0
  let stressDays = 0
  let habitRatioSum = 0
  let habitDays = 0
  let checkInDays = 0
  let wellnessSum = 0
  let wellnessDays = 0

  const symptomValues: Partial<Record<SymptomKey, number[]>> = {}
  let symptomDaysLogged = 0
  let allSymptomValues: number[] = []

  for (const day of days) {
    const meals = mealsForDate(data, day)
    const log = data.logs[day]
    if (meals.length > 0) {
      mealsLoggedDays += 1
      allMeals.push(...meals)
      const dailyFood = getDailyFoodScore(data, day)
      if (!dailyFood.provisional) {
        foodScoreSum += dailyFood.score
        foodScoreDays += 1
      }
      if (meals.every(hasCompleteNutritionData)) {
        const totals = sumNutrition(meals)
        proteinSum += totals.protein
        fibreSum += totals.fibre
        calorieSum += totals.calories
        nutritionDays += 1
      }
    }
    if (log?.waterMl) {
      waterSum += log.waterMl
      waterDays += 1
    }
    if (log?.sleep) {
      const hours = sleepDurationMinutes(log.sleep.bedtime, log.sleep.wakeTime) / 60
      sleepHoursSum += hours
      sleepQualitySum += log.sleep.quality
      sleepDays += 1
    }
    if (log?.activities?.length) {
      activityDays += 1
      activityMins += log.activities.reduce((sum, a) => sum + a.minutes, 0)
      stepsSum += log.activities.reduce((sum, a) => sum + a.steps, 0)
    }
    if (typeof log?.stress === 'number') {
      stressSum += log.stress
      stressDays += 1
    }
    if (log && (Object.values(log.habits ?? {}).some(Boolean) || log.checkInDone)) {
      const completed = data.habits.filter((h) => log.habits?.[h.id]).length
      habitRatioSum += data.habits.length ? completed / data.habits.length : 0
      habitDays += 1
    }
    if (log?.checkInDone) checkInDays += 1
    const wellness = getDailyWellness(data, day)
    if (wellness.hasAny) {
      wellnessSum += wellness.score
      wellnessDays += 1
    }
    if (log?.symptoms) {
      let any = false
      for (const s of SYMPTOMS) {
        const value = log.symptoms[s.key]
        if (typeof value === 'number') {
          any = true
          ;(symptomValues[s.key] ??= []).push(value)
          allSymptomValues.push(value)
        }
      }
      if (any) symptomDaysLogged += 1
    }
  }

  const symptoms = SYMPTOMS.map((s) => {
    const values = symptomValues[s.key] ?? []
    return {
      key: s.key,
      label: s.label,
      avg: values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : 0,
      days: values.length,
    }
  })
    .filter((s) => s.days > 0)
    .sort((a, b) => b.avg - a.avg)

  const ratings = allMeals.map((meal) => rateMeal(meal)).filter((rating) => rating.hasNutritionData).map((rating) => rating.score)
  const missing: string[] = []
  if (foodScoreDays === 0) missing.push(allMeals.length > 0 ? 'No complete nutrition days yet' : 'No meals logged')
  if (sleepDays === 0) missing.push('No sleep logged')
  if (waterDays === 0) missing.push('No water logged')
  if (stressDays === 0) missing.push('No stress or mood check-ins')
  if (habitDays === 0) missing.push('No habits marked')
  if (symptomDaysLogged === 0) missing.push('No symptoms logged')

  return {
    start: days[0],
    end: days[days.length - 1],
    days,
    mealsLoggedDays,
    mealsCount: allMeals.length,
    avgFoodScore: foodScoreDays ? Math.round(foodScoreSum / foodScoreDays) : null,
    avgMealRating: ratings.length ? round1(ratings.reduce((a, b) => a + b, 0) / ratings.length) : null,
    avgProtein: nutritionDays ? round1(proteinSum / nutritionDays) : null,
    avgFibre: nutritionDays ? round1(fibreSum / nutritionDays) : null,
    avgCalories: nutritionDays ? Math.round(calorieSum / nutritionDays) : null,
    avgWater: waterDays ? Math.round(waterSum / waterDays) : null,
    waterLoggedDays: waterDays,
    avgSleepHrs: sleepDays ? round1(sleepHoursSum / sleepDays) : null,
    avgSleepQuality: sleepDays ? round1(sleepQualitySum / sleepDays) : null,
    sleepDays,
    activityMins,
    activityDays,
    avgSteps: activityDays ? Math.round(stepsSum / activityDays) : null,
    avgStress: stressDays ? round1(stressSum / stressDays) : null,
    stressDays,
    habitConsistency: habitDays ? Math.round((habitRatioSum / habitDays) * 100) : null,
    habitDays,
    checkInDays,
    avgWellness: wellnessDays ? Math.round(wellnessSum / wellnessDays) : null,
    symptoms,
    symptomAvg: allSymptomValues.length
      ? round1(allSymptomValues.reduce((a, b) => a + b, 0) / allSymptomValues.length)
      : null,
    symptomDaysLogged,
    cycle: getCycleInfo(data, endKey),
    missing,
  }
}

export interface WeeklyReport {
  summary: WeekSummary
  previous: WeekSummary
  wentWell: string[]
  improve: string[]
  suggestions: string[]
  missing: string[]
  deltas: {
    foodScore: number | null
    wellness: number | null
    symptoms: number | null
    sleep: number | null
    water: number | null
  }
}

function deltaOf(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null) return null
  return round1(current - previous)
}

export function getWeeklyReport(data: LunaData, endKey: DateKey = todayKey()): WeeklyReport {
  const summary = getWeekSummary(data, endKey)
  const previous = getWeekSummary(data, addDaysKey(endKey, -7))
  const profile = data.profile
  const s = summary
  const wentWell: string[] = []
  const improve: string[] = []
  const suggestions: string[] = []

  // What went well
  if (s.avgFoodScore !== null && s.avgFoodScore >= 75) {
    wentWell.push(`Your meals averaged a food score of ${s.avgFoodScore}/100 — balanced, protein-forward plates.`)
  } else if (s.avgProtein !== null && s.avgProtein >= profile.proteinTarget * 0.8) {
    wentWell.push(`You averaged ${s.avgProtein}g of protein a day — a steady, filling habit.`)
  }
  if (s.avgFibre !== null && s.avgFibre >= profile.fibreTarget * 0.8) {
    wentWell.push(`Fibre averaged ${s.avgFibre}g a day — lovely for digestion and steady energy.`)
  }
  if (s.avgSleepHrs !== null && s.avgSleepHrs >= 7) {
    wentWell.push(`You slept about ${s.avgSleepHrs} hours a night on the days you logged sleep.`)
  }
  if (s.activityDays >= 3) {
    wentWell.push(`You moved on ${s.activityDays} days this week — ${s.activityMins} minutes in total.`)
  }
  if (s.avgWater !== null && s.avgWater >= profile.waterGoalMl * 0.8) {
    wentWell.push(`Hydration stayed close to your goal — about ${(s.avgWater / 1000).toFixed(1)}L a day.`)
  }
  if (s.habitConsistency !== null && s.habitConsistency >= 55) {
    wentWell.push(`Gentle habits were completed ${s.habitConsistency}% of the time on the days you checked in.`)
  }
  if (s.symptomDaysLogged >= 3) {
    wentWell.push(`You checked in with your symptoms on ${s.symptomDaysLogged} days — that makes your patterns easier to see.`)
  }
  if (s.cycle.hasData && s.cycle.cycleDay) {
    wentWell.push(`You are on cycle day ${s.cycle.cycleDay}${s.cycle.phase ? ` — the ${PHASE_META[s.cycle.phase].short.toLowerCase()} phase is an estimate` : ''}.`)
  }
  if (wentWell.length === 0) {
    wentWell.push('You showed up for yourself this week — that always counts, even when the data is light.')
  }

  // Areas to improve (gently)
  if (s.avgWater !== null && s.avgWater < profile.waterGoalMl * 0.8) {
    improve.push(`Water averaged ${s.avgWater}ml, a little under your ${profile.waterGoalMl}ml goal.`)
  } else if (s.avgWater === null) {
    improve.push('Hydration was not logged — a quick water tap each time you drink makes it effortless.')
  }
  if (s.avgProtein !== null && s.avgProtein < profile.proteinTarget * 0.8) {
    improve.push(`Protein averaged ${s.avgProtein}g against a gentle target of ${profile.proteinTarget}g.`)
  }
  if (s.avgFibre !== null && s.avgFibre < profile.fibreTarget * 0.8) {
    improve.push(`Fibre averaged ${s.avgFibre}g against your ${profile.fibreTarget}g goal — vegetables, dal or millets can help.`)
  }
  if (s.avgSleepHrs !== null && s.avgSleepHrs < 7) {
    improve.push(`Sleep averaged ${s.avgSleepHrs} hours — a slightly earlier wind-down could feel restorative.`)
  }
  if (s.avgStress !== null && s.avgStress >= 3.5) {
    improve.push(`Stress averaged ${s.avgStress}/5 — worth a gentle look at what is draining you.`)
  }
  if (s.mealsLoggedDays > 0 && s.mealsLoggedDays < 4) {
    improve.push(`Meals were logged on ${s.mealsLoggedDays} of 7 days — logging a little more often gives clearer insight.`)
  }
  const topSymptom = s.symptoms[0]
  if (topSymptom && topSymptom.avg >= 2.5) {
    improve.push(`${topSymptom.label} was your most logged symptom (average ${topSymptom.avg}/5) — worth noting for your doctor if it persists.`)
  }
  if (s.activityDays > 0 && s.activityDays < 3) {
    improve.push(`You moved on ${s.activityDays} day${s.activityDays === 1 ? '' : 's'} — two or three short sessions might feel good.`)
  }

  // Three practical suggestions
  const suggestionPool: string[] = []
  if (s.avgProtein === null || s.avgProtein < profile.proteinTarget * 0.85) {
    suggestionPool.push('Start the day with a protein-rich breakfast — masala eggs, moong dal chilla or curd with seeds.')
  }
  if (s.avgFibre === null || s.avgFibre < profile.fibreTarget * 0.85) {
    suggestionPool.push('Add one fibre-rich item to lunch and dinner: a bowl of dal, vegetable palya, ragi roti or a small salad.')
  }
  if (s.avgWater === null || s.avgWater < profile.waterGoalMl) {
    suggestionPool.push(`Keep a bottle nearby and sip towards ${profile.waterGoalMl}ml — two glasses on waking is an easy start.`)
  }
  if (s.avgSleepHrs === null || s.avgSleepHrs < 7.5) {
    suggestionPool.push('Choose a 20-minute wind-down — dim lights, no screens — to ease towards a consistent bedtime.')
  }
  if (topSymptom?.key === 'sugarCravings' || (s.avgStress ?? 0) >= 3.5) {
    suggestionPool.push('Keep roasted chana, makhana or nuts handy for evening cravings, and pair sweets with a protein.')
  }
  if (s.activityDays < 4) {
    suggestionPool.push('Try a 10-minute walk after lunch or dinner; movement after meals helps steady blood sugar.')
  }
  if (topSymptom?.key === 'bloating') {
    suggestionPool.push('Notice how bloating responds to meals — smaller portions, cooked vegetables and a slow walk afterwards can be gentler.')
  }
  if (summary.cycle.overdue) {
    suggestionPool.push('Your period is later than estimated — if pregnancy is possible, consider a test, and remember a delayed period is not always PCOS.')
  }
  suggestionPool.push('Do one gentle symptom check-in on a set day each week so patterns become easier to spot.')
  suggestionPool.push('Prepare one easy snack and one easy protein ahead of time — planning removes mid-day friction.')
  suggestions.push(...suggestionPool.slice(0, 3))

  const missing = summary.missing.slice()
  if (summary.cycle.hasData && summary.cycle.history.lengths.length < 2) {
    missing.push('Cycle history is still short — log another period start to see your average')
  }

  return {
    summary,
    previous,
    wentWell: wentWell.slice(0, 5),
    improve: improve.slice(0, 4),
    suggestions: suggestions.slice(0, 3),
    missing,
    deltas: {
      foodScore: deltaOf(s.avgFoodScore, previous.avgFoodScore),
      wellness: deltaOf(s.avgWellness, previous.avgWellness),
      symptoms: deltaOf(s.symptomAvg, previous.symptomAvg),
      sleep: deltaOf(s.avgSleepHrs, previous.avgSleepHrs),
      water: deltaOf(s.avgWater, previous.avgWater),
    },
  }
}

// ---------------------------------------------------------------------------
// My Body Patterns — gentle correlations
// ---------------------------------------------------------------------------

export interface PatternGroup {
  label: string
  avg: number
  count: number
}

export interface PatternResult {
  id: string
  title: string
  factorLabel: string
  symptomLabel: string
  description: string
  groups: PatternGroup[]
  enough: boolean
  n: number
  minPerGroup: number
  hasData: boolean
  observation: string
  direction: 'higher' | 'lower' | 'similar' | 'unclear'
  tip: string
}

interface DayAggregate {
  date: DateKey
  meals: Meal[]
  hasMeals: boolean
  log?: DailyLog
  dairy: boolean
  avgHunger: number | null
  sleepHrs: number | null
  activityMins: number
  fibre: number | null
  sugar: number | null
  protein: number | null
}

function buildDayAggregates(data: LunaData, days: DateKey[]): DayAggregate[] {
  return days.map((date) => {
    const meals = mealsForDate(data, date)
    const totals = sumNutrition(meals)
    const log = data.logs[date]
    const dairy = meals.some((m) => m.tags?.includes('dairy'))
    const hungerRatings = meals.map((m) => m.hunger).filter((h) => typeof h === 'number' && h >= 1 && h <= 5)
    const sleepHrs = log?.sleep
      ? sleepDurationMinutes(log.sleep.bedtime, log.sleep.wakeTime) / 60
      : null
    const activityMins = (log?.activities ?? []).reduce((sum, a) => sum + a.minutes, 0)
    return {
      date,
      meals,
      hasMeals: meals.length > 0,
      log,
      dairy,
      avgHunger: hungerRatings.length ? hungerRatings.reduce((a, b) => a + b, 0) / hungerRatings.length : null,
      sleepHrs,
      activityMins,
      fibre: meals.length > 0 && meals.every((meal) => hasKnownNutritionField(meal, 'fibre')) ? totals.fibre : null,
      sugar: meals.length > 0 && meals.every((meal) => hasKnownNutritionField(meal, 'sugar')) ? totals.sugar : null,
      protein:
        meals.length > 0 && meals.every((meal) => hasKnownNutritionField(meal, 'protein')) ? totals.protein : null,
    }
  })
}

function symptomOf(agg: DayAggregate, key: SymptomKey): number | null {
  const value = agg.log?.symptoms?.[key]
  return typeof value === 'number' ? value : null
}

function makePattern(args: {
  id: string
  title: string
  factorLabel: string
  symptomLabel: string
  description: string
  firstLabel: string
  secondLabel: string
  firstValues: number[]
  secondValues: number[]
  minPerGroup?: number
  isEmpty?: boolean
  higherText: (a: number, b: number) => string
  lowerText: (a: number, b: number) => string
  similarText: (a: number, b: number) => string
  emptyText: string
  tip: string
}): PatternResult {
  const minPerGroup = args.minPerGroup ?? 3
  const first = args.firstValues
  const second = args.secondValues
  const n = first.length + second.length
  const avg = (values: number[]) => (values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : 0)
  const groups: PatternGroup[] = [
    { label: args.firstLabel, avg: avg(first), count: first.length },
    { label: args.secondLabel, avg: avg(second), count: second.length },
  ]
  const enough = first.length >= minPerGroup && second.length >= minPerGroup
  const hasData = n > 0
  if (!enough) {
    return {
      id: args.id,
      title: args.title,
      factorLabel: args.factorLabel,
      symptomLabel: args.symptomLabel,
      description: args.description,
      groups,
      enough: false,
      n,
      minPerGroup,
      hasData,
      observation: args.emptyText,
      direction: 'unclear',
      tip: args.tip,
    }
  }
  const diff = groups[0].avg - groups[1].avg
  let direction: PatternResult['direction'] = 'similar'
  let observation = args.similarText(groups[0].avg, groups[1].avg)
  if (diff >= 0.4) {
    direction = 'higher'
    observation = args.higherText(groups[0].avg, groups[1].avg)
  } else if (diff <= -0.4) {
    direction = 'lower'
    observation = args.lowerText(groups[0].avg, groups[1].avg)
  }
  return {
    id: args.id,
    title: args.title,
    factorLabel: args.factorLabel,
    symptomLabel: args.symptomLabel,
    description: args.description,
    groups,
    enough: true,
    n,
    minPerGroup,
    hasData,
    observation,
    direction,
    tip: args.tip,
  }
}

export const PATTERN_WINDOWS = [30, 60, 90] as const

export function getPatterns(data: LunaData, windowDays: number = 30, endKey: DateKey = todayKey()): PatternResult[] {
  const days = lastNDays(windowDays, endKey)
  const aggs = buildDayAggregates(data, days)
  const profile = data.profile
  const results: PatternResult[] = []

  // 1. Dairy & acne
  {
    const first: number[] = []
    const second: number[] = []
    for (const agg of aggs) {
      const acne = symptomOf(agg, 'acne')
      if (acne === null || !agg.hasMeals) continue
      ;(agg.dairy ? first : second).push(acne)
    }
    results.push(
      makePattern({
        id: 'dairy-acne',
        title: 'Dairy & acne',
        factorLabel: 'dairy',
        symptomLabel: 'Acne',
        description: 'Compares your acne ratings on days with dairy and days without.',
        firstLabel: 'Days with dairy',
        secondLabel: 'Days without dairy',
        firstValues: first,
        secondValues: second,
        higherText: (a, b) => `Your acne ratings averaged a little higher on days with dairy (${a} vs ${b}). That is a pattern to notice, not a cause.`,
        lowerText: (a, b) => `Your acne ratings averaged lower on days with dairy (${a} vs ${b}).`,
        similarText: (a, b) => `Your acne ratings looked similar on dairy and dairy-free days (${a} vs ${b}).`,
        emptyText: 'Not enough shared days yet. Log meals and acne on at least 3 days with dairy and 3 without to see a pattern.',
        tip: 'If dairy seems to matter for you, try noticing portion and type (curd, milk, paneer) alongside your skin over a few weeks.',
      }),
    )
  }

  // 2. Added sugar & fatigue (energy)
  {
    const first: number[] = []
    const second: number[] = []
    for (const agg of aggs) {
      const fatigue = symptomOf(agg, 'fatigue')
      if (fatigue === null || agg.sugar === null) continue
      ;(agg.sugar >= 30 ? first : second).push(fatigue)
    }
    results.push(
      makePattern({
        id: 'sugar-energy',
        title: 'Added sugar & energy dips',
        factorLabel: 'high-sugar days',
        symptomLabel: 'Fatigue',
        description: 'Looks at how tired you felt on higher-sugar days (30g+ added sugar) compared with lower-sugar days.',
        firstLabel: 'Higher-sugar days',
        secondLabel: 'Lower-sugar days',
        firstValues: first,
        secondValues: second,
        higherText: (a, b) => `You felt more tired on higher-sugar days — fatigue averaged ${a} vs ${b} on lower-sugar days.`,
        lowerText: (a, b) => `On higher-sugar days your fatigue ratings were lower (${a} vs ${b}).`,
        similarText: (a, b) => `Fatigue looked similar on higher- and lower-sugar days (${a} vs ${b}).`,
        emptyText: 'Not enough shared days yet. Log meals and fatigue on at least 3 higher-sugar and 3 lower-sugar days to compare.',
        tip: 'When you enjoy something sweet, pairing it with protein or a walk afterwards can soften the energy dip.',
      }),
    )
  }

  // 3. Fibre & bloating
  {
    const first: number[] = []
    const second: number[] = []
    for (const agg of aggs) {
      const bloating = symptomOf(agg, 'bloating')
      if (bloating === null || agg.fibre === null) continue
      ;(agg.fibre < 20 ? first : second).push(bloating)
    }
    results.push(
      makePattern({
        id: 'fibre-bloating',
        title: 'Fibre & bloating',
        factorLabel: 'low-fibre days',
        symptomLabel: 'Bloating',
        description: 'Compares bloating on days with under 20g of fibre and days with 20g or more.',
        firstLabel: 'Lower-fibre days',
        secondLabel: 'Higher-fibre days',
        firstValues: first,
        secondValues: second,
        higherText: (a, b) => `Bloating averaged a little higher on lower-fibre days (${a} vs ${b}).`,
        lowerText: (a, b) => `Bloating averaged lower on lower-fibre days (${a} vs ${b}). Sometimes sudden fibre increases can feel bloating too — slow and steady helps.`,
        similarText: (a, b) => `Bloating looked similar across lower- and higher-fibre days (${a} vs ${b}).`,
        emptyText: 'Not enough shared days yet. Log meals and bloating on at least 3 lower-fibre and 3 higher-fibre days to compare.',
        tip: 'Increase fibre gradually, cook vegetables well, and pair it with enough water.',
      }),
    )
  }

  // 4. Protein & hunger
  {
    const first: number[] = []
    const second: number[] = []
    for (const agg of aggs) {
      if (agg.protein === null || agg.avgHunger === null) continue
      ;(agg.protein >= profile.proteinTarget * 0.85 ? first : second).push(agg.avgHunger)
    }
    results.push(
      makePattern({
        id: 'protein-hunger',
        title: 'Protein & hunger',
        factorLabel: 'protein',
        symptomLabel: 'Hunger before meals',
        description: `Compares your average hunger rating before meals on days that reached about ${Math.round(profile.proteinTarget * 0.85)}g of protein and days that did not.`,
        firstLabel: 'Higher-protein days',
        secondLabel: 'Lower-protein days',
        firstValues: first,
        secondValues: second,
        higherText: (a, b) => `Your hunger ratings before meals were higher on higher-protein days (${a} vs ${b}).`,
        lowerText: (a, b) => `Your hunger ratings before meals tended to be lower on days with more protein (${a} vs ${b}). Satisfying protein helps meals hold you.`,
        similarText: (a, b) => `Hunger ratings looked similar across protein levels (${a} vs ${b}).`,
        emptyText: 'Not enough shared days yet. Add hunger ratings when you log meals — after 3 higher-protein and 3 lower-protein days, a pattern can appear.',
        tip: 'Include 15–20g of protein at breakfast and see whether your mid-morning hunger changes.',
      }),
    )
  }

  // 5. Sleep & fatigue
  {
    const first: number[] = []
    const second: number[] = []
    for (const agg of aggs) {
      const fatigue = symptomOf(agg, 'fatigue')
      if (fatigue === null || agg.sleepHrs === null) continue
      ;(agg.sleepHrs >= 7 ? first : second).push(fatigue)
    }
    results.push(
      makePattern({
        id: 'sleep-fatigue',
        title: 'Sleep & fatigue',
        factorLabel: 'sleep',
        symptomLabel: 'Fatigue',
        description: 'Compares fatigue on days with 7 hours of sleep or more and days with less.',
        firstLabel: '7h+ of sleep',
        secondLabel: 'Under 7h of sleep',
        firstValues: first,
        secondValues: second,
        higherText: (a, b) => `Fatigue ratings were actually higher on well-slept days (${a} vs ${b}) — worth a closer look at other factors.`,
        lowerText: (a, b) => `Your fatigue ratings were lower on days with 7 hours or more of sleep (${a} vs ${b}). Sleep and energy may be connected for you.`,
        similarText: (a, b) => `Fatigue ratings looked similar on shorter and longer sleep days (${a} vs ${b}).`,
        emptyText: 'Not enough shared days yet. Log sleep and fatigue on at least 3 nights of each kind to compare.',
        tip: 'A consistent wake-up time often helps energy more than an occasional long sleep.',
      }),
    )
  }

  // 6. Stress & sugar cravings
  {
    const first: number[] = []
    const second: number[] = []
    for (const agg of aggs) {
      const cravings = symptomOf(agg, 'sugarCravings')
      const stress = agg.log?.stress
      if (cravings === null || typeof stress !== 'number') continue
      if (stress >= 4) first.push(cravings)
      else if (stress <= 2) second.push(cravings)
    }
    results.push(
      makePattern({
        id: 'stress-cravings',
        title: 'Stress & sugar cravings',
        factorLabel: 'high-stress days',
        symptomLabel: 'Sugar cravings',
        description: 'Compares sugar cravings on high-stress days (4–5/5) and calmer days (1–2/5).',
        firstLabel: 'High-stress days',
        secondLabel: 'Calmer days',
        firstValues: first,
        secondValues: second,
        higherText: (a, b) => `Sugar cravings were stronger on higher-stress days (${a} vs ${b}). Stress and cravings often travel together.`,
        lowerText: (a, b) => `Sugar cravings were lower on higher-stress days (${a} vs ${b}).`,
        similarText: (a, b) => `Sugar cravings looked similar on calmer and more stressful days (${a} vs ${b}).`,
        emptyText: 'Not enough shared days yet. Log your stress and cravings on at least 3 calmer and 3 more stressful days to compare.',
        tip: 'Notice your stress level before reaching for something sweet — sometimes a pause or a walk is what the craving is asking for.',
      }),
    )
  }

  // 7. Exercise & energy
  {
    const first: number[] = []
    const second: number[] = []
    for (const agg of aggs) {
      const fatigue = symptomOf(agg, 'fatigue')
      if (fatigue === null) continue
      ;(agg.activityMins > 0 ? first : second).push(fatigue)
    }
    results.push(
      makePattern({
        id: 'exercise-energy',
        title: 'Movement & energy',
        factorLabel: 'movement',
        symptomLabel: 'Fatigue',
        description: 'Compares fatigue on days with movement and rest days.',
        firstLabel: 'Days with movement',
        secondLabel: 'Rest days',
        firstValues: first,
        secondValues: second,
        higherText: (a, b) => `Fatigue ratings were higher on days with movement (${a} vs ${b}). Rest days matter too.`,
        lowerText: (a, b) => `Fatigue ratings were lower on days with movement (${a} vs ${b}). Gentle movement may be giving you energy.`,
        similarText: (a, b) => `Fatigue ratings looked similar on movement and rest days (${a} vs ${b}).`,
        emptyText: 'Not enough shared days yet. Log movement and fatigue on at least 3 active and 3 rest days to compare.',
        tip: 'A gentle walk counts. Start with 10 minutes and notice how you feel afterwards.',
      }),
    )
  }

  // 8. Cycle phase & acne
  {
    const cycles = getCycleInfo(data, endKey)
    const first: number[] = []
    const second: number[] = []
    if (cycles.hasData) {
      for (const agg of aggs) {
        const acne = symptomOf(agg, 'acne')
        if (acne === null) continue
        const phase = getPhaseForDate(agg.date, data.periods, cycles.avgCycleLength, cycles.periodDuration)?.phase
        if (phase === 'luteal') first.push(acne)
        else if (phase === 'follicular') second.push(acne)
      }
    }
    results.push(
      makePattern({
        id: 'phase-acne',
        title: 'Cycle phase & acne',
        factorLabel: 'cycle phase',
        symptomLabel: 'Acne',
        description: 'Compares acne in the estimated luteal phase and follicular phase.',
        firstLabel: 'Estimated luteal phase',
        secondLabel: 'Estimated follicular phase',
        firstValues: first,
        secondValues: second,
        higherText: (a, b) => `Acne ratings averaged higher in the estimated luteal phase (${a} vs ${b}). Skin often responds to the premenstrual shift.`,
        lowerText: (a, b) => `Acne ratings averaged lower in the estimated luteal phase (${a} vs ${b}).`,
        similarText: (a, b) => `Acne ratings looked similar in the estimated luteal and follicular phases (${a} vs ${b}).`,
        emptyText: 'Not enough shared days yet. Log a period start and daily symptoms for a few weeks to compare cycle phases.',
        tip: 'Phases are calendar estimates only — ovulation cannot be confirmed by dates alone, especially with irregular cycles.',
      }),
    )
  }

  return results
}

// ---------------------------------------------------------------------------
// Affirmations
// ---------------------------------------------------------------------------

export const AFFIRMATIONS: string[] = [
  'Your body deserves patience, not punishment.',
  'Progress is not always visible.',
  'You are allowed to have slower days.',
  'Consistency is built gently.',
  'Your worth is not measured by a number.',
  'Listening to your body is a skill, and you are learning it.',
  'Small, kind habits add up quietly.',
  'Rest is part of the rhythm, not a break from it.',
  "You don't have to fix yourself to care for yourself.",
  'One nourishing meal is enough for today.',
  'Your cycle is information, not a verdict.',
  'Gentleness is a form of discipline too.',
  'You are more than your energy levels today.',
  'There is no perfect day — only the next small step.',
]

export function getDailyAffirmation(dateKey: DateKey = todayKey()): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86400000)
  return AFFIRMATIONS[Math.abs(dayNumber) % AFFIRMATIONS.length]
}

// ---------------------------------------------------------------------------
// Education & safety
// ---------------------------------------------------------------------------

export interface EducationArticle {
  id: string
  title: string
  category: string
  readMinutes: number
  summary: string
  body: string[]
}

export const EDUCATION: EducationArticle[] = [
  {
    id: 'pcos-basics',
    title: 'Understanding PCOS',
    category: 'PCOS',
    readMinutes: 2,
    summary: 'PCOS is a common hormonal condition. It is not your fault, and it is manageable with support.',
    body: [
      'Polycystic ovary syndrome (PCOS) is a common hormonal condition that can affect ovulation, periods, skin, hair and metabolism. It is diagnosed by a doctor using a combination of history, examination and tests — not by any single symptom or app.',
      'PCOS looks different for everyone. Some people have irregular periods, some have acne or unwanted hair growth, and some have none of these. Your experience is valid even if it does not match a textbook.',
      'PCOS is not something you caused, and it is not something you have to fix alone. Nutrition, movement, sleep and stress care can support how you feel day to day, alongside individualised medical follow-up.',
    ],
  },
  {
    id: 'insulin-resistance',
    title: 'Insulin resistance',
    category: 'Hormones',
    readMinutes: 2,
    summary: 'Insulin helps move sugar into cells. Sometimes cells respond less well, and the body works harder.',
    body: [
      'Insulin resistance means the body’s cells respond less strongly to insulin, so the pancreas makes more of it. Over time this can affect energy, cravings and hormone balance.',
      'Signs a doctor may look for include darkened, velvety skin around the neck or underarms, and blood tests such as fasting glucose, insulin or HbA1c. Ask your doctor whether testing is appropriate for you.',
      'Protein-forward meals, fibre, gentle movement after meals and adequate sleep all support steadier blood sugar. This is supportive care, not a cure or a substitute for medical assessment.',
    ],
  },
  {
    id: 'menstrual-irregularities',
    title: 'When cycles vary',
    category: 'Cycles',
    readMinutes: 2,
    summary: 'Cycle length can change with stress, sleep, travel, illness and PCOS. A late period is not a verdict.',
    body: [
      'A typical cycle is anywhere from about 21 to 35 days, and it can vary month to month — especially with PCOS. Calendar predictions are estimates, not certainties.',
      'A delayed period is not necessarily caused by PCOS. If pregnancy is a possibility, consider a pregnancy test. If your periods are absent for 90 days or more, or if you have bleeding that is very heavy or painful, seek medical evaluation.',
      'Tracking dates and symptoms helps you and your doctor see the whole picture. It does not replace a clinical assessment.',
    ],
  },
  {
    id: 'nutrition',
    title: 'Eating well, gently',
    category: 'Nutrition',
    readMinutes: 3,
    summary: 'No single food fixes PCOS. Balanced plates, protein and fibre are supportive — and food can still be a joy.',
    body: [
      'There is no forbidden food list for PCOS. Rather than cutting out foods, aim for plates that carry protein, fibre, colourful vegetables and a source of healthy fat, most of the time.',
      'Indian kitchens already offer a lot: dal, chana, rajma, paneer, curd, eggs, fish, millets like ragi, and seasonal vegetables. Adding protein to breakfast and vegetables to lunch and dinner can be a simple start.',
      'Gentle nutrition is sustainable nutrition. A meal that feels balanced over a week matters more than any single perfect day, and celebrating food you enjoy is part of wellbeing.',
    ],
  },
  {
    id: 'sleep',
    title: 'Sleep and your hormones',
    category: 'Lifestyle',
    readMinutes: 2,
    summary: 'Poor or irregular sleep can make cravings, energy and mood feel harder to manage.',
    body: [
      'Sleep affects appetite hormones, blood sugar and stress. Irregular bedtimes or short nights can leave you reaching for quick energy and feeling more tired the next day.',
      'A consistent wake-up time, a dim wind-down and a cool, quiet room can help. Aim for 7–9 hours, and let a rest day or quiet evening be part of the plan.',
      'If you snore heavily, wake unrefreshed or feel sleepy during the day, mention it to your doctor — sleep quality is worth investigating.',
    ],
  },
  {
    id: 'movement',
    title: 'Movement that meets you where you are',
    category: 'Lifestyle',
    readMinutes: 2,
    summary: 'A walk counts. You do not need intense workouts to support your health.',
    body: [
      'Movement helps the body use glucose more effectively, supports mood and builds strength. For PCOS, a mix of everyday walking, gentle strength work and rest is often supportive.',
      'A 10-minute walk after a meal can be a simple start. Stretching or yoga on low-energy days counts just as much as a longer session on a good day.',
      'The best movement is the one you will return to. Choose what feels kind, and let rest days be part of the plan rather than a failure.',
    ],
  },
  {
    id: 'androgens',
    title: 'Acne, hair and androgens',
    category: 'Hormones',
    readMinutes: 2,
    summary: 'Higher androgen activity can show up as acne, hair fall or hair growth in new places.',
    body: [
      'Androgens are hormones everyone has. In PCOS they can be more active, which may show up as acne, thinning scalp hair, or coarser hair on the face and body.',
      'These changes can be frustrating, and they are common — they are not a sign that something is wrong with you as a person. Suitable skincare and medical treatment options exist.',
      'If acne is scarring or affecting your wellbeing, or if hair changes are distressing, a dermatologist or gynaecologist can discuss evidence-based options with you.',
    ],
  },
  {
    id: 'screening',
    title: 'Tests and when to seek care',
    category: 'Care',
    readMinutes: 2,
    summary: 'Screening should be individualised. Bring your notes and questions to your appointment.',
    body: [
      'Depending on your history, a doctor may consider tests such as thyroid function, prolactin, fasting glucose and insulin, HbA1c, lipid profile, vitamin D or androgen levels. There is no one-size-fits-all panel.',
      'Seek medical care sooner if periods are absent for 90 days or more, bleeding is very heavy or painful, you have signs of pregnancy, or you feel low in mood or anxious in a way that affects daily life.',
      'This app helps you prepare observations for your appointment. It does not diagnose, prescribe or replace medical advice.',
    ],
  },
]

export const SAFETY_REMINDERS: string[] = [
  'A delayed period is not necessarily caused by PCOS.',
  'If pregnancy is possible, consider a pregnancy test.',
  'Seek medical evaluation if periods are absent for 90 days or more.',
  'Darkened skin around the neck or underarms can be associated with insulin resistance.',
  'Individualised medical follow-up is important — this app supports your notes but does not diagnose or treat.',
  'PCOS cannot be cured through diet. Food can support how you feel, alongside medical care.',
]

// ---------------------------------------------------------------------------
// Formats for export / reports
// ---------------------------------------------------------------------------

export function formatDayForReport(key: DateKey): string {
  return `${weekdayNarrow(key)} ${formatShort(key)}`
}
