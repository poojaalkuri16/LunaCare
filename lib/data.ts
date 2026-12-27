import { todayKey } from './date.ts'
import { FOOD_CATEGORIES, FOOD_LIBRARY, type FoodCategory, type FoodItem } from './foods.ts'
import { buildSampleBundle, habitDefaults } from './sample.ts'
import type {
  ActivityLog,
  ActivityType,
  DailyLog,
  DateKey,
  FlowIntensity,
  HabitDef,
  JournalEntry,
  LunaData,
  Meal,
  MealCategory,
  MealSource,
  MedicationLog,
  MoodKey,
  NutritionField,
  PeriodRecord,
  Profile,
  Settings,
  SymptomKey,
} from './types'
import { emptyNutrition, NUTRITION_FIELDS } from './types.ts'

export const STORAGE_KEY = 'lunacare:data:v1'
const DATA_VERSION = 2

export const DEFAULT_PROFILE: Profile = {
  name: '',
  age: 0,
  heightCm: 0,
  weightKg: undefined,
  dietaryPreference: 'Non-vegetarian',
  conditions: ['PCOS'],
  goals: ['Understand my cycle', 'More protein & fibre', 'Gentle movement', 'Better sleep'],
  avgCycleLength: 30,
  periodDuration: 5,
  waterGoalMl: 2500,
  proteinTarget: 65,
  fibreTarget: 30,
  calorieTarget: 0,
  sleepTargetHrs: 8,
  activityTargetMins: 30,
  stepTarget: 7000,
}

export const DEFAULT_REPORT_QUESTIONS = [
  'Should I undergo insulin resistance screening?',
  'Should my androgen levels be evaluated?',
  'Are there nutritional deficiencies worth testing for?',
  'What treatment options are appropriate for me?',
]

export const DEFAULT_SETTINGS: Settings = {
  notifications: { dailyCheckIn: true, periodReminder: true, weeklyReport: true },
  privacy: { showGarden: true, showAffirmation: true, blurScores: false },
}

export function createEmptyData(): LunaData {
  return {
    version: DATA_VERSION,
    profile: { ...DEFAULT_PROFILE, conditions: [...DEFAULT_PROFILE.conditions], goals: [...DEFAULT_PROFILE.goals] },
    periods: [],
    meals: [],
    customFoods: [],
    logs: {},
    habits: habitDefaults(),
    journal: [],
    savedAffirmations: [],
    favoriteFoods: [],
    medications: [],
    reportQuestions: [...DEFAULT_REPORT_QUESTIONS],
    doctorNotes: '',
    settings: {
      notifications: { ...DEFAULT_SETTINGS.notifications },
      privacy: { ...DEFAULT_SETTINGS.privacy },
    },
    completedReports: [],
    celebrated: [],
    sampleLoaded: false,
  }
}

export function createEmptyDataFor(name: string): LunaData {
  const base = createEmptyData()
  const clean = name.trim().slice(0, 80)
  return clean ? { ...base, profile: { ...base.profile, name: clean } } : base
}

export function createInitialData(withSample = false): LunaData {
  const base = createEmptyData()
  if (!withSample) return base
  const today = todayKey()
  const sample = buildSampleBundle(today)
  return {
    ...base,
    periods: sample.periods,
    meals: sample.meals,
    logs: sample.logs,
    journal: sample.journal,
    medications: sample.medications,
    savedAffirmations: sample.savedAffirmations,
    favoriteFoods: sample.favoriteFoods,
    sampleLoaded: true,
  }
}

type UnknownRecord = Record<string, unknown>

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const MEAL_CATEGORIES: readonly MealCategory[] = [
  'earlyMorning',
  'breakfast',
  'midMorning',
  'lunch',
  'eveningSnack',
  'dinner',
]
const MEAL_SOURCES: readonly MealSource[] = ['homemade', 'outside']
const FLOW_LEVELS: readonly FlowIntensity[] = ['light', 'medium', 'heavy']
const ACTIVITY_TYPES: readonly ActivityType[] = ['walking', 'strength', 'yoga', 'cycling', 'other']
const MOOD_KEYS: readonly MoodKey[] = ['calm', 'happy', 'tired', 'anxious', 'low', 'irritable', 'hopeful']
const SYMPTOM_KEYS: readonly SymptomKey[] = [
  'acne',
  'hairFall',
  'facialHair',
  'bodyHair',
  'bloating',
  'fatigue',
  'sugarCravings',
  'moodChanges',
  'headaches',
  'cramps',
  'breastTenderness',
  'skinChanges',
]
const FOOD_CATEGORY_KEYS = FOOD_CATEGORIES.map((category) => category.key)

const TEXT_MAX = 600
const LONG_TEXT_MAX = 20_000
const PHOTO_MAX = 2_500_000

function cleanText(value: unknown, fallback = '', max = TEXT_MAX): string {
  return typeof value === 'string' ? value.slice(0, max) : fallback
}

function optionalText(value: unknown, max = TEXT_MAX): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value.slice(0, max) : undefined
}

function cleanBool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function cleanNumber(value: unknown, fallback: number, min: number, max: number, integer = false): number {
  const n = typeof value === 'number' ? value : Number.NaN
  if (!Number.isFinite(n)) return fallback
  const clamped = Math.min(max, Math.max(min, n))
  return integer ? Math.round(clamped) : clamped
}

function cleanDateKey(value: unknown): DateKey | null {
  if (typeof value !== 'string' || !DATE_KEY_PATTERN.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day
    ? value
    : null
}

function cleanOptionalNumber(value: unknown, min: number, max: number, integer = false): number {
  if (value === undefined || value === null || value === '') return 0
  const number = typeof value === 'number' ? value : Number.NaN
  if (!Number.isFinite(number) || number < min || number > max) return 0
  return integer ? Math.round(number) : number
}

function cleanEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}

function isAllowedEnum<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
}

function cleanStringList(value: unknown, maxItems: number, maxLength = TEXT_MAX): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const item of value.slice(0, maxItems)) {
    if (typeof item === 'string') out.push(item.slice(0, maxLength))
  }
  return out
}

function cleanBooleanRecord(value: unknown, maxEntries = 200): Record<string, boolean> {
  if (!isRecord(value)) return {}
  const out: Record<string, boolean> = {}
  for (const [key, raw] of Object.entries(value).slice(0, maxEntries)) {
    if (typeof raw === 'boolean') out[key.slice(0, 80)] = raw
  }
  return out
}

function cleanPhoto(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > PHOTO_MAX) return undefined
  if (value.startsWith('data:image/') || value.startsWith('https://') || value.startsWith('/')) return value
  return undefined
}

function cleanProfile(raw: UnknownRecord, base: Profile): Profile {
  const weight =
    typeof raw.weightKg === 'number' && Number.isFinite(raw.weightKg) && raw.weightKg >= 25 && raw.weightKg <= 300
      ? Math.round(raw.weightKg * 10) / 10
      : undefined
  return {
    name: cleanText(raw.name, base.name, 80).trim() || base.name,
    age: cleanOptionalNumber(raw.age, 10, 100, true),
    heightCm: cleanOptionalNumber(raw.heightCm, 100, 230, true),
    weightKg: weight,
    dietaryPreference: cleanText(raw.dietaryPreference, base.dietaryPreference, 40),
    conditions: cleanStringList(raw.conditions, 30, 80),
    goals: cleanStringList(raw.goals, 30, 120),
    avgCycleLength: cleanNumber(raw.avgCycleLength, base.avgCycleLength, 20, 90, true),
    periodDuration: cleanNumber(raw.periodDuration, base.periodDuration, 1, 14, true),
    waterGoalMl: cleanNumber(raw.waterGoalMl, base.waterGoalMl, 500, 8000, true),
    proteinTarget: cleanNumber(raw.proteinTarget, base.proteinTarget, 20, 200, true),
    fibreTarget: cleanNumber(raw.fibreTarget, base.fibreTarget, 10, 80, true),
    calorieTarget: cleanOptionalNumber(raw.calorieTarget, 1000, 5000, true),
    sleepTargetHrs: cleanNumber(raw.sleepTargetHrs, base.sleepTargetHrs, 4, 12),
    activityTargetMins: cleanNumber(raw.activityTargetMins, base.activityTargetMins, 5, 240, true),
    stepTarget: cleanNumber(raw.stepTarget, base.stepTarget, 500, 50_000, true),
  }
}

function cleanSettings(raw: UnknownRecord, base: Settings): Settings {
  const notifications = isRecord(raw.notifications) ? raw.notifications : {}
  const privacy = isRecord(raw.privacy) ? raw.privacy : {}
  return {
    notifications: {
      dailyCheckIn: cleanBool(notifications.dailyCheckIn, base.notifications.dailyCheckIn),
      periodReminder: cleanBool(notifications.periodReminder, base.notifications.periodReminder),
      weeklyReport: cleanBool(notifications.weeklyReport, base.notifications.weeklyReport),
    },
    privacy: {
      showGarden: cleanBool(privacy.showGarden, base.privacy.showGarden),
      showAffirmation: cleanBool(privacy.showAffirmation, base.privacy.showAffirmation),
      blurScores: cleanBool(privacy.blurScores, base.privacy.blurScores),
    },
  }
}

function cleanPeriods(value: unknown): PeriodRecord[] {
  if (!Array.isArray(value)) return []
  const candidates: PeriodRecord[] = []
  for (const item of value.slice(0, 2000)) {
    if (!isRecord(item)) continue
    const startDate = cleanDateKey(item.startDate)
    const endDate = item.endDate === undefined || item.endDate === null || item.endDate === ''
      ? undefined
      : cleanDateKey(item.endDate) ?? undefined
    if (!startDate) continue
    // A supplied end date must be a real calendar date and cannot precede its start.
    if (item.endDate !== undefined && item.endDate !== null && item.endDate !== '' && !endDate) continue
    if (endDate && endDate < startDate) continue
    candidates.push({
      id: cleanText(item.id, `period-${candidates.length}`, 80),
      startDate,
      endDate,
      flow: cleanEnum(item.flow, FLOW_LEVELS, 'medium'),
      cramps: cleanNumber(item.cramps, 0, 0, 5, true),
      pain: cleanNumber(item.pain, 0, 0, 10, true),
      bloodColor: optionalText(item.bloodColor, 60),
      clots: optionalText(item.clots, 60),
      notes: optionalText(item.notes, TEXT_MAX),
      sample: cleanBool(item.sample) || undefined,
    })
  }

  // Stable chronological ordering; reject duplicate starts and records that overlap
  // a preceding period with a known end date.
  candidates.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id))
  const accepted: PeriodRecord[] = []
  const seenStarts = new Set<string>()
  let previousKnownEnd: string | undefined
  for (const period of candidates) {
    if (seenStarts.has(period.startDate)) continue
    if (previousKnownEnd && period.startDate <= previousKnownEnd) continue
    accepted.push(period)
    seenStarts.add(period.startDate)
    if (period.endDate) previousKnownEnd = period.endDate
  }
  return accepted
}

function cleanMeals(value: unknown): Meal[] {
  if (!Array.isArray(value)) return []
  const out: Meal[] = []
  const nutritionBase = emptyNutrition()
  const nutritionFieldSet = new Set<string>(NUTRITION_FIELDS)
  for (const item of value.slice(0, 20_000)) {
    if (!isRecord(item)) continue
    const date = cleanDateKey(item.date)
    if (!date) continue
    const nutritionRaw = isRecord(item.nutrition) ? item.nutrition : {}
    out.push({
      id: cleanText(item.id, `meal-${out.length}`, 80),
      date,
      category: cleanEnum(item.category, MEAL_CATEGORIES, 'lunch'),
      name: cleanText(item.name, 'Meal', 160).trim() || 'Meal',
      portion: cleanText(item.portion, '', 80),
      time: cleanText(item.time, '', 10),
      ingredients: cleanText(item.ingredients, '', 1000),
      cookingMethod: cleanText(item.cookingMethod, '', 120),
      source: cleanEnum(item.source, MEAL_SOURCES, 'homemade'),
      nutrition: {
        calories: cleanNumber(nutritionRaw.calories, nutritionBase.calories, 0, 20_000),
        protein: cleanNumber(nutritionRaw.protein, nutritionBase.protein, 0, 1000),
        carbs: cleanNumber(nutritionRaw.carbs, nutritionBase.carbs, 0, 2000),
        fat: cleanNumber(nutritionRaw.fat, nutritionBase.fat, 0, 1000),
        fibre: cleanNumber(nutritionRaw.fibre, nutritionBase.fibre, 0, 500),
        sugar: cleanNumber(nutritionRaw.sugar, nutritionBase.sugar, 0, 1000),
        vegServings: cleanNumber(nutritionRaw.vegServings, nutritionBase.vegServings, 0, 50),
        fruitServings: cleanNumber(nutritionRaw.fruitServings, nutritionBase.fruitServings, 0, 50),
      },
      nutritionKnownFields: Array.isArray(item.nutritionKnownFields)
        ? [...new Set(item.nutritionKnownFields.filter(
            (field): field is NutritionField => typeof field === 'string' && nutritionFieldSet.has(field),
          ))]
        : undefined,
      hunger: cleanNumber(item.hunger, 3, 1, 5, true),
      fullness: cleanNumber(item.fullness, 3, 1, 5, true),
      notes: cleanText(item.notes, '', 1000),
      photo: cleanPhoto(item.photo),
      foodId: optionalText(item.foodId, 80),
      tags: cleanStringList(item.tags, 20, 60),
      sample: cleanBool(item.sample) || undefined,
      createdAt: cleanNumber(item.createdAt, Date.now(), 0, 9_999_999_999_999, true),
    })
  }

  return out
}

function cleanCustomPreparationTime(item: UnknownRecord): number | undefined {
  const value = item.prepMinutes
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    (value === 0 && item.prepMinutesKnown !== true)
  ) {
    return undefined
  }
  return value
}

export function appendCustomFood(data: LunaData, food: FoodItem): LunaData {
  return { ...data, customFoods: [...data.customFoods, food] }
}

export function updateCustomFoodInData(
  data: LunaData,
  id: string,
  input: Omit<FoodItem, 'id' | 'estimate'>,
): LunaData {
  const index = data.customFoods.findIndex((food) => food.id === id)
  if (index === -1) return data
  const customFoods = [...data.customFoods]
  customFoods[index] = { ...input, id, estimate: true }
  return { ...data, customFoods }
}

function cleanCustomFoods(value: unknown): FoodItem[] {
  if (!Array.isArray(value)) return []
  const builtInIds = new Set(FOOD_LIBRARY.map((food) => food.id))
  const seenIds = new Set(builtInIds)
  const knownNutritionFieldSet = new Set<string>(NUTRITION_FIELDS)
  const out: FoodItem[] = []
  for (const item of value.slice(0, 2000)) {
    if (!isRecord(item)) continue
    const id = cleanText(item.id, '', 80)
    const name = cleanText(item.name, '', 80).trim()
    if (!id || seenIds.has(id) || !name) continue
    seenIds.add(id)
    const nutritionRaw = isRecord(item.nutrition) ? item.nutrition : {}
    const nutritionBase = emptyNutrition()
    const prepMinutes = cleanCustomPreparationTime(item)
    out.push({
      id,
      name,
      categories: Array.isArray(item.categories)
        ? [...new Set(item.categories.filter((category): category is FoodCategory => isAllowedEnum(category, FOOD_CATEGORY_KEYS)))]
        : [],
      mealSlots: Array.isArray(item.mealSlots)
        ? [...new Set(item.mealSlots.filter((slot): slot is MealCategory => isAllowedEnum(slot, MEAL_CATEGORIES)))]
        : [...MEAL_CATEGORIES],
      description: cleanText(item.description, '', 1000),
      serving: cleanText(item.serving, '', 120),
      prepMinutes,
      prepMinutesKnown: prepMinutes !== undefined && item.prepMinutesKnown === true ? true : undefined,
      ingredients: cleanStringList(item.ingredients, 100, 120),
      nutrition: {
        calories: cleanNumber(nutritionRaw.calories, nutritionBase.calories, 0, 20_000),
        protein: cleanNumber(nutritionRaw.protein, nutritionBase.protein, 0, 1000),
        carbs: cleanNumber(nutritionRaw.carbs, nutritionBase.carbs, 0, 2000),
        fat: cleanNumber(nutritionRaw.fat, nutritionBase.fat, 0, 1000),
        fibre: cleanNumber(nutritionRaw.fibre, nutritionBase.fibre, 0, 500),
        sugar: cleanNumber(nutritionRaw.sugar, nutritionBase.sugar, 0, 1000),
        vegServings: cleanNumber(nutritionRaw.vegServings, nutritionBase.vegServings, 0, 50),
        fruitServings: cleanNumber(nutritionRaw.fruitServings, nutritionBase.fruitServings, 0, 50),
      },
      nutritionKnownFields: Array.isArray(item.nutritionKnownFields)
        ? [...new Set(item.nutritionKnownFields.filter(
          (field): field is NutritionField => typeof field === 'string' && knownNutritionFieldSet.has(field),
          ))]
        : [],
      tags: cleanStringList(item.tags, 20, 60),
      diet: cleanEnum(item.diet, ['veg', 'nonveg', 'vegan'] as const, 'veg'),
      containsDairy: cleanBool(item.containsDairy) || undefined,
      estimate: true,
    })
  }
  return out
}

function cleanActivity(raw: UnknownRecord, index: number): ActivityLog {
  return {
    id: cleanText(raw.id, `activity-${index}`, 80),
    type: cleanEnum(raw.type, ACTIVITY_TYPES, 'other'),
    minutes: cleanNumber(raw.minutes, 0, 0, 1440, true),
    steps: cleanNumber(raw.steps, 0, 0, 200_000, true),
  }
}

function cleanSymptomMap(raw: unknown): Partial<Record<SymptomKey, number>> {
  const out: Partial<Record<SymptomKey, number>> = {}
  if (!isRecord(raw)) return out
  for (const key of SYMPTOM_KEYS) {
    const value = raw[key]
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = cleanNumber(value, 0, 0, 5, true)
  }
  return out
}

function cleanDailyLog(raw: UnknownRecord, date: DateKey): DailyLog {
  const log: DailyLog = {
    date,
    waterMl: cleanNumber(raw.waterMl, 0, 0, 100_000, true),
    activities: Array.isArray(raw.activities)
      ? raw.activities.slice(0, 50).filter(isRecord).map(cleanActivity)
      : [],
    symptoms: cleanSymptomMap(raw.symptoms),
    habits: cleanBooleanRecord(raw.habits),
  }
  if (isRecord(raw.sleep)) {
    log.sleep = {
      bedtime: cleanText(raw.sleep.bedtime, '22:30', 10),
      wakeTime: cleanText(raw.sleep.wakeTime, '06:30', 10),
      quality: cleanNumber(raw.sleep.quality, 3, 1, 5, true),
    }
  }
  if (typeof raw.stress === 'number') log.stress = cleanNumber(raw.stress, 3, 1, 5, true)
  if (isAllowedEnum(raw.mood, MOOD_KEYS)) log.mood = raw.mood
  const journal = optionalText(raw.journal, LONG_TEXT_MAX)
  if (journal) log.journal = journal
  const symptomNotes = optionalText(raw.symptomNotes, LONG_TEXT_MAX)
  if (symptomNotes) log.symptomNotes = symptomNotes
  if (raw.checkInDone === true) log.checkInDone = true
  if (raw.sample === true) log.sample = true
  return log
}

function cleanLogs(value: unknown): Record<DateKey, DailyLog> {
  if (!isRecord(value)) return {}
  const out: Record<DateKey, DailyLog> = {}
  let count = 0
  for (const [key, raw] of Object.entries(value)) {
    if (count >= 5000) break
    const date = cleanDateKey(key)
    if (!date || !isRecord(raw)) continue
    out[date] = cleanDailyLog(raw, date)
    count += 1
  }
  return out
}

function cleanHabits(value: unknown, base: HabitDef[]): HabitDef[] {
  if (!Array.isArray(value)) return base
  const out: HabitDef[] = []
  for (const item of value.slice(0, 100)) {
    if (!isRecord(item)) continue
    const name = cleanText(item.name, '', 80).trim()
    if (!name) continue
    out.push({
      id: cleanText(item.id, `habit-${out.length}`, 80),
      name,
      description: optionalText(item.description, 200),
      weeklyGoal: cleanNumber(item.weeklyGoal, 5, 1, 7, true),
      custom: cleanBool(item.custom) || undefined,
    })
  }
  return out.length > 0 ? out : base
}

function cleanJournal(value: unknown): JournalEntry[] {
  if (!Array.isArray(value)) return []
  const out: JournalEntry[] = []
  for (const item of value.slice(0, 5000)) {
    if (!isRecord(item)) continue
    const date = cleanDateKey(item.date)
    if (!date) continue
    out.push({
      id: cleanText(item.id, `journal-${out.length}`, 80),
      date,
      feel: cleanText(item.feel, '', 2000),
      wentWell: cleanText(item.wentWell, '', LONG_TEXT_MAX),
      hard: cleanText(item.hard, '', LONG_TEXT_MAX),
      reflections: cleanText(item.reflections, '', LONG_TEXT_MAX),
      questions: cleanText(item.questions, '', LONG_TEXT_MAX),
      moodTags: Array.isArray(item.moodTags)
        ? item.moodTags.filter((tag): tag is MoodKey => isAllowedEnum(tag, MOOD_KEYS)).slice(0, 20)
        : [],
      sample: cleanBool(item.sample) || undefined,
      createdAt: cleanNumber(item.createdAt, Date.now(), 0, 9_999_999_999_999, true),
    })
  }
  return out
}

function cleanMedications(value: unknown): MedicationLog[] {
  if (!Array.isArray(value)) return []
  const out: MedicationLog[] = []
  for (const item of value.slice(0, 5000)) {
    if (!isRecord(item)) continue
    const date = cleanDateKey(item.date)
    if (!date) continue
    const name = cleanText(item.name, '', 120).trim()
    if (!name) continue
    out.push({
      id: cleanText(item.id, `med-${out.length}`, 80),
      date,
      name,
      dosage: cleanText(item.dosage, '', 80),
      time: cleanText(item.time, '', 10),
      status: item.status === 'skipped' ? 'skipped' : 'taken',
      sample: cleanBool(item.sample) || undefined,
    })
  }
  return out
}

/**
 * Rebuilds a complete LunaData object from untrusted input: every field is
 * type-checked, clamped and length-limited, and invalid records are dropped.
 */
export function sanitizeWellnessData(input: unknown): LunaData {
  if (!isRecord(input)) throw new Error('Wellness data must be an object')
  const base = createEmptyData()
  const profileInput = isRecord(input.profile) ? input.profile : {}
  const settingsInput = isRecord(input.settings) ? input.settings : {}
  const reportQuestions = cleanStringList(input.reportQuestions, 100, 300)
  return {
    version: DATA_VERSION,
    profile: cleanProfile(profileInput, base.profile),
    periods: cleanPeriods(input.periods),
    meals: cleanMeals(input.meals),
    customFoods: cleanCustomFoods(input.customFoods),
    logs: cleanLogs(input.logs),
    habits: cleanHabits(input.habits, base.habits),
    journal: cleanJournal(input.journal),
    savedAffirmations: cleanStringList(input.savedAffirmations, 200, 300),
    favoriteFoods: cleanStringList(input.favoriteFoods, 2000, 120),
    medications: cleanMedications(input.medications),
    reportQuestions: reportQuestions.length > 0 ? reportQuestions : base.reportQuestions,
    doctorNotes: cleanText(input.doctorNotes, '', LONG_TEXT_MAX),
    settings: cleanSettings(settingsInput, base.settings),
    completedReports: cleanStringList(input.completedReports, 500, 20),
    celebrated: cleanStringList(input.celebrated, 2000, 200),
    sampleLoaded: cleanBool(input.sampleLoaded),
  }
}

export function parseStoredData(raw: string | null | undefined): LunaData | null {
  if (!raw) return null
  try {
    return sanitizeWellnessData(JSON.parse(raw))
  } catch {
    return null
  }
}
