import { addDaysKey, diffDays, sleepDurationMinutes, todayKey } from './date.ts'
import { getFoodById } from './foods.ts'
import { AFFIRMATIONS, HABIT_SUGGESTIONS } from './health.ts'
import { sumNutrition } from './nutrition.ts'
import type {
  ActivityLog,
  DailyLog,
  DateKey,
  FlowIntensity,
  HabitDef,
  JournalEntry,
  Meal,
  MealCategory,
  MedicationLog,
  MoodKey,
  PeriodRecord,
  SymptomKey,
} from './types'
import { NUTRITION_FIELDS } from './types.ts'

export interface SampleBundle {
  periods: PeriodRecord[]
  meals: Meal[]
  logs: Record<DateKey, DailyLog>
  journal: JournalEntry[]
  medications: MedicationLog[]
  savedAffirmations: string[]
  favoriteFoods: string[]
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)))
}

const SLOT_TIMES: Record<MealCategory, string> = {
  earlyMorning: '06:40',
  breakfast: '08:30',
  midMorning: '11:00',
  lunch: '13:10',
  eveningSnack: '17:15',
  dinner: '20:15',
}

const SLOT_ORDER: MealCategory[] = ['earlyMorning', 'breakfast', 'midMorning', 'lunch', 'eveningSnack', 'dinner']

const BREAKFASTS = ['masala-eggs', 'veggie-oats', 'idli-sambar', 'ragi-dosa', 'veg-upma', 'moong-chilla']
const LUNCH_LOW_FIBRE = ['rice-dal', 'chicken-curry-rice', 'curd-rice', 'egg-curry-rice']
const LUNCH_HIGH_FIBRE = ['chapati-dal', 'rajma-rice', 'chole-chapati', 'veg-palya-chapati', 'chapati-paneer', 'fish-curry-rice']
const DINNER_LOW_FIBRE = ['curd-rice', 'rice-dal', 'egg-curry-rice']
const DINNER_HIGH_FIBRE = ['chapati-dal', 'ragi-mudde-saaru', 'grilled-chicken-salad', 'paneer-bhurji-chapati', 'moong-chilla', 'veg-palya-chapati']
const MID_MORNING = ['guava', 'apple', 'papaya', 'roasted-chana', 'almonds', 'banana', 'orange', 'pomegranate']
const EVENING_SNACKS = ['roasted-chana', 'makhana', 'sprouts-chaat', 'boiled-eggs', 'guava', 'peanuts', 'plain-curd']
const MOOD_LIST: MoodKey[] = ['calm', 'happy', 'hopeful', 'tired', 'anxious', 'irritable', 'low']

function makeMeal(
  date: DateKey,
  category: MealCategory,
  foodId: string,
  rng: () => number,
  hunger: number,
  index: number,
  extraTag?: string,
): Meal | null {
  const food = getFoodById(foodId)
  if (!food) return null
  const hour = Number(SLOT_TIMES[category].slice(0, 2))
  return {
    id: `sample-meal-${date}-${category}-${index}`,
    date,
    category,
    name: food.name,
    portion: food.serving,
    time: SLOT_TIMES[category],
    ingredients: food.ingredients.join(', '),
    cookingMethod: rng() < 0.3 ? 'Steamed' : rng() < 0.5 ? 'Sautéed' : 'Home-cooked',
    source: rng() < 0.14 ? 'outside' : 'homemade',
    nutrition: { ...food.nutrition },
    nutritionKnownFields: [...NUTRITION_FIELDS],
    hunger: clampInt(hunger, 1, 5),
    fullness: clampInt(hunger + 2, 2, 5),
    notes: '',
    foodId,
    tags: extraTag ? [...food.tags, extraTag] : [...food.tags],
    sample: true,
    createdAt: Date.parse(`${date}T${String(hour).padStart(2, '0')}:00:00`) + index,
  }
}

function todaySampleMeals(date: DateKey): Meal[] {
  const rng = mulberry32(7)
  const meals: Meal[] = []
  const specs: { id: string; category: MealCategory; time: string; hunger: number }[] = [
    { id: 'idli-sambar', category: 'breakfast', time: '08:20', hunger: 2 },
    { id: 'guava', category: 'midMorning', time: '11:05', hunger: 2 },
    { id: 'chicken-curry-rice', category: 'lunch', time: '13:10', hunger: 3 },
    { id: 'roasted-chana', category: 'eveningSnack', time: '17:15', hunger: 2 },
  ]
  specs.forEach((spec, index) => {
    const meal = makeMeal(date, spec.category, spec.id, rng, spec.hunger, index)
    if (meal) meals.push({ ...meal, time: spec.time, hunger: spec.hunger, fullness: spec.hunger + 2 })
  })
  return meals
}

function buildSampleMeals(today: DateKey): { meals: Meal[]; byDate: Map<DateKey, Meal[]> } {
  const rng = mulberry32(20250614)
  const meals: Meal[] = [...todaySampleMeals(today)]
  const byDate = new Map<DateKey, Meal[]>()
  byDate.set(today, meals.filter((m) => m.date === today))

  for (let offset = 1; offset <= 29; offset++) {
    const date = addDaysKey(today, -offset)
    const dayMeals: Meal[] = []
    const lowFibreDay = rng() < 0.42
    const sweetDay = rng() < 0.3
    const dairySnack = rng() < 0.36
    let index = 0

    const add = (foodId: string, category: MealCategory) => {
      const meal = makeMeal(date, category, foodId, rng, 3, index++)
      if (meal) dayMeals.push(meal)
    }

    if (rng() < 0.3) add('banana', 'earlyMorning')
    if (rng() < 0.9) add(BREAKFASTS[Math.floor(rng() * BREAKFASTS.length)], 'breakfast')
    if (rng() < 0.75) add(MID_MORNING[Math.floor(rng() * MID_MORNING.length)], 'midMorning')
    if (rng() < 0.96) {
      add((lowFibreDay ? LUNCH_LOW_FIBRE : LUNCH_HIGH_FIBRE)[Math.floor(rng() * (lowFibreDay ? LUNCH_LOW_FIBRE.length : LUNCH_HIGH_FIBRE.length))], 'lunch')
    }
    if (rng() < 0.9) {
      const snackPool = sweetDay ? ['mysore-pak', 'peanut-chikki'] : EVENING_SNACKS
      add(snackPool[Math.floor(rng() * snackPool.length)], 'eveningSnack')
    }
    if (dairySnack) add('plain-curd', 'midMorning')
    if (rng() < 0.9) {
      add((lowFibreDay ? DINNER_LOW_FIBRE : DINNER_HIGH_FIBRE)[Math.floor(rng() * (lowFibreDay ? DINNER_LOW_FIBRE.length : DINNER_HIGH_FIBRE.length))], 'dinner')
    }

    // Hunger ratings reflect how satisfying the day's protein was
    const totals = sumNutrition(dayMeals)
    const highProtein = totals.protein >= 55
    for (const meal of dayMeals) {
      const base = highProtein ? 1 : 3
      meal.hunger = clampInt(base + (rng() < 0.5 ? 0 : 1), 1, 5)
      meal.fullness = clampInt(meal.hunger + 2, 2, 5)
    }

    dayMeals.sort((a, b) => SLOT_ORDER.indexOf(a.category) - SLOT_ORDER.indexOf(b.category))
    meals.push(...dayMeals)
    byDate.set(date, dayMeals)
  }

  meals.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.createdAt - b.createdAt))
  return { meals, byDate }
}

function buildSamplePeriods(today: DateKey): PeriodRecord[] {
  const offsets = [144, 116, 83, 54, 23]
  const durations = [5, 5, 6, 4, 4]
  const flows: FlowIntensity[] = ['heavy', 'medium', 'heavy', 'light', 'medium']
  const cramps = [3, 2, 4, 1, 2]
  const pain = [6, 4, 7, 3, 4]
  const notes = ['', '', 'A heavier cycle — rested more.', '', 'Gentle start this cycle.']
  return offsets.map((offset, index) => {
    const startDate = addDaysKey(today, -offset)
    return {
      id: `sample-period-${index + 1}`,
      startDate,
      endDate: addDaysKey(startDate, durations[index] - 1),
      flow: flows[index],
      cramps: cramps[index],
      pain: pain[index],
      bloodColor: index % 2 === 0 ? 'Dark red' : 'Bright red',
      clots: index === 2 ? 'Small' : 'None',
      notes: notes[index],
      sample: true,
    }
  })
}

function buildSampleLogs(today: DateKey, mealsByDate: Map<DateKey, Meal[]>): Record<DateKey, DailyLog> {
  const rng = mulberry32(90210)
  const logs: Record<DateKey, DailyLog> = {}
  const habitIds = HABIT_SUGGESTIONS.map((h) => h.id)

  for (let offset = 0; offset <= 29; offset++) {
    const date = addDaysKey(today, -offset)
    const isToday = offset === 0
    const dayMeals = mealsByDate.get(date) ?? []
    const dayTotals = sumNutrition(dayMeals)
    const lowFibreDay = dayMeals.length > 0 && dayTotals.fibre < 20
    const sweetDay = offset > 0 && dayTotals.sugar >= 30
    const dairyDay = offset > 0 && dayMeals.some((meal) => meal.tags?.includes('dairy'))
    const active = rng() < 0.52
    const shortSleep = rng() < 0.38

    // Sleep
    const bedMinutes = shortSleep ? 23 * 60 + 40 + Math.floor(rng() * 50) : 22 * 60 + 20 + Math.floor(rng() * 50)
    const wakeMinutes = shortSleep ? 6 * 60 + 20 + Math.floor(rng() * 40) : 7 * 60 + Math.floor(rng() * 55)
    const fmt = (mins: number) => `${String(Math.floor((mins % 1440) / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
    const bedtime = isToday ? '23:00' : fmt(bedMinutes)
    const wakeTime = isToday ? '07:00' : fmt(wakeMinutes)
    const sleepHours = sleepDurationMinutes(bedtime, wakeTime) / 60

    // Movement
    const activities: ActivityLog[] = []
    if (isToday) {
      activities.push({ id: `sample-act-${date}-1`, type: 'yoga', minutes: 20, steps: 0 })
    } else if (active) {
      const roll = rng()
      if (roll < 0.55) {
        activities.push({ id: `sample-act-${date}-1`, type: 'walking', minutes: 25 + Math.floor(rng() * 15), steps: 4500 + Math.floor(rng() * 3000) })
      } else if (roll < 0.78) {
        activities.push({ id: `sample-act-${date}-1`, type: 'yoga', minutes: 20 + Math.floor(rng() * 15), steps: 0 })
      } else {
        activities.push({ id: `sample-act-${date}-1`, type: 'strength', minutes: 25 + Math.floor(rng() * 15), steps: 0 })
      }
    }

    // Water
    const water = isToday ? 1250 : rng() < 0.05 ? 0 : 1400 + Math.floor(rng() * 4) * 300
    const stress = isToday ? 2 : [2, 2, 3, 3, 4, 4, 5][Math.floor(rng() * 7)]

    const fatigue = clampInt(2.1 + (sleepHours < 7 ? 1.8 : 0) + (sweetDay ? 1 : 0) - (activities.length ? 0.7 : 0) + (rng() - 0.5) * 0.6, 0, 5)
    const acne = dairyDay ? clampInt(1 + Math.floor(rng() * 2), 1, 3) : clampInt(rng() < 0.7 ? 0 : 1, 0, 1)
    const bloating = lowFibreDay ? clampInt(2 + Math.floor(rng() * 2), 2, 3) : clampInt(rng() < 0.6 ? 0 : 1, 0, 1)
    const cravings = stress >= 4 ? clampInt(3 + Math.floor(rng() * 2), 3, 4) : stress <= 2 ? clampInt(rng() < 0.6 ? 0 : 1, 0, 1) : 2

    const symptoms: Partial<Record<SymptomKey, number>> = {
      acne,
      hairFall: isToday ? 1 : clampInt(rng() < 0.35 ? 1 + Math.floor(rng() * 2) : 0, 0, 2),
      facialHair: clampInt(rng() < 0.2 ? 1 : 0, 0, 1),
      bodyHair: 0,
      bloating: isToday ? 0 : bloating,
      fatigue: isToday ? 1 : fatigue,
      sugarCravings: isToday ? 0 : cravings,
      moodChanges: isToday ? 0 : clampInt(stress >= 4 ? 2 : rng() < 0.3 ? 1 : 0, 0, 2),
      headaches: clampInt(rng() < 0.2 ? 1 : 0, 0, 1),
      cramps: 0,
      breastTenderness: clampInt(rng() < 0.18 ? 1 : 0, 0, 1),
      skinChanges: clampInt(rng() < 0.2 ? 1 : 0, 0, 1),
    }
    // Cramps around the sample period start (23 days ago and 54 days ago)
    if (offset >= 23 && offset <= 25) symptoms.cramps = clampInt(2 + (offset === 23 ? 1 : 0), 0, 4)
    if (offset <= 1) symptoms.breastTenderness = 1

    // Habits
    const habits: Record<string, boolean> = {}
    for (const id of habitIds) {
      const probability = id === 'water' ? (water >= 2500 ? 0.9 : 0.25) : id === 'activity' ? (activities.length ? 0.95 : 0.08) : id === 'walk-after-meals' ? 0.45 : 0.68
      if (isToday) continue
      if (rng() < probability) habits[id] = true
    }
    if (isToday) {
      for (const id of ['protein-breakfast', 'veg-meals', 'whole-fruit', 'fibre-food', 'activity', 'consistent-sleep', 'symptom-checkin', 'meal-logging']) {
        habits[id] = true
      }
    }

    logs[date] = {
      date,
      waterMl: water,
      sleep: { bedtime, wakeTime, quality: isToday ? 4 : shortSleep ? 2 + Math.floor(rng() * 2) : 3 + Math.floor(rng() * 3) },
      activities,
      stress,
      mood: isToday ? 'calm' : MOOD_LIST[Math.floor(rng() * MOOD_LIST.length)],
      symptoms,
      habits,
      checkInDone: isToday ? true : Object.keys(habits).length >= 5,
      sample: true,
    }
  }
  return logs
}

export function buildSampleBundle(today: DateKey = todayKey()): SampleBundle {
  const { meals, byDate } = buildSampleMeals(today)
  const periods = buildSamplePeriods(today)
  const logs = buildSampleLogs(today, byDate)

  const journal: JournalEntry[] = [
    {
      id: 'sample-journal-1',
      date: addDaysKey(today, -2),
      feel: 'A little tired in the afternoon, but calm overall.',
      wentWell: 'I had a protein-rich breakfast and a short walk after lunch.',
      hard: 'The evening sugar craving was strong — I had a small sweet and moved on.',
      reflections: 'Eating a proper lunch seems to make the afternoon feel steadier.',
      questions: '',
      moodTags: ['calm', 'tired'],
      sample: true,
      createdAt: Date.parse(`${addDaysKey(today, -2)}T21:00:00`),
    },
    {
      id: 'sample-journal-2',
      date: addDaysKey(today, -8),
      feel: 'Bloated and a bit low on energy in the morning.',
      wentWell: 'I logged everything and drank water between meetings.',
      hard: 'Sleep was late and I skipped my walk.',
      reflections: 'Bloating seems to ease on days with dal and vegetables at lunch.',
      questions: 'Should I ask my doctor about checking my vitamin D and thyroid?',
      moodTags: ['tired', 'low'],
      sample: true,
      createdAt: Date.parse(`${addDaysKey(today, -8)}T21:30:00`),
    },
    {
      id: 'sample-journal-3',
      date: addDaysKey(today, -15),
      feel: 'Hopeful. Starting to notice small patterns.',
      wentWell: 'Meals were balanced and I slept by 11 for three days in a row.',
      hard: 'Cravings were louder on the stressful workday.',
      reflections: 'Stress and sugar cravings really do seem to show up together for me.',
      questions: '',
      moodTags: ['hopeful', 'happy'],
      sample: true,
      createdAt: Date.parse(`${addDaysKey(today, -15)}T20:45:00`),
    },
  ]

  const medications: MedicationLog[] = [
    { id: 'sample-med-1', date: today, name: 'Vitamin D3', dosage: '1 tablet (as prescribed)', time: '09:00', status: 'taken', sample: true },
    { id: 'sample-med-2', date: addDaysKey(today, -1), name: 'Vitamin D3', dosage: '1 tablet (as prescribed)', time: '09:00', status: 'taken', sample: true },
    { id: 'sample-med-3', date: addDaysKey(today, -2), name: 'Vitamin D3', dosage: '1 tablet (as prescribed)', time: '09:00', status: 'skipped', sample: true },
  ]

  return {
    periods,
    meals,
    logs,
    journal,
    medications,
    savedAffirmations: [AFFIRMATIONS[0], AFFIRMATIONS[3]],
    favoriteFoods: ['idli-sambar', 'ragi-dosa', 'rajma-rice', 'grilled-chicken-salad', 'guava'],
  }
}

export function stripSampleData<T extends { sample?: boolean }>(items: T[]): T[] {
  return items.filter((item) => !item.sample)
}

export function habitDefaults(): HabitDef[] {
  return HABIT_SUGGESTIONS.map((h) => ({ ...h }))
}

export function daysSinceStart(periods: PeriodRecord[], today: DateKey = todayKey()): number | null {
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate))
  if (!sorted.length) return null
  return diffDays(today, sorted[sorted.length - 1].startDate)
}
