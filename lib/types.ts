import type { FoodItem } from './foods'

export type DateKey = string // local calendar day, 'YYYY-MM-DD'

export type MealCategory =
  | 'earlyMorning'
  | 'breakfast'
  | 'midMorning'
  | 'lunch'
  | 'eveningSnack'
  | 'dinner'

export interface Nutrition {
  calories: number
  protein: number // grams
  carbs: number // grams
  fat: number // grams
  fibre: number // grams
  sugar: number // added sugar, grams
  vegServings: number
  fruitServings: number
}

export const NUTRITION_FIELDS = [
  'calories',
  'protein',
  'carbs',
  'fat',
  'fibre',
  'sugar',
  'vegServings',
  'fruitServings',
] as const

export type NutritionField = (typeof NUTRITION_FIELDS)[number]

export type MealSource = 'homemade' | 'outside'

export interface Meal {
  id: string
  date: DateKey
  category: MealCategory
  name: string
  portion: string
  time: string
  ingredients: string
  cookingMethod: string
  source: MealSource
  nutrition: Nutrition
  nutritionKnownFields?: NutritionField[]
  hunger: number // 1-5
  fullness: number // 1-5
  notes: string
  photo?: string
  foodId?: string
  tags: string[]
  sample?: boolean
  createdAt: number
}

export type FlowIntensity = 'light' | 'medium' | 'heavy'

export interface PeriodRecord {
  id: string
  startDate: DateKey
  endDate?: DateKey
  flow: FlowIntensity
  cramps: number // 0-5
  pain: number // 0-10
  bloodColor?: string
  clots?: string
  notes?: string
  sample?: boolean
}

export interface SleepLog {
  bedtime: string // HH:mm
  wakeTime: string // HH:mm
  quality: number // 1-5
}

export type ActivityType = 'walking' | 'strength' | 'yoga' | 'cycling' | 'other'

export interface ActivityLog {
  id: string
  type: ActivityType
  minutes: number
  steps: number
}

export type MoodKey = 'calm' | 'happy' | 'tired' | 'anxious' | 'low' | 'irritable' | 'hopeful'

export type SymptomKey =
  | 'acne'
  | 'hairFall'
  | 'facialHair'
  | 'bodyHair'
  | 'bloating'
  | 'fatigue'
  | 'sugarCravings'
  | 'moodChanges'
  | 'headaches'
  | 'cramps'
  | 'breastTenderness'
  | 'skinChanges'

export interface DailyLog {
  date: DateKey
  waterMl: number
  sleep?: SleepLog
  activities: ActivityLog[]
  stress?: number // 1-5
  mood?: MoodKey
  journal?: string
  symptoms: Partial<Record<SymptomKey, number>> // 0-5
  symptomNotes?: string
  habits: Record<string, boolean>
  checkInDone?: boolean
  sample?: boolean
}

export interface HabitDef {
  id: string
  name: string
  description?: string
  weeklyGoal: number // days per week
  custom?: boolean
}

export interface JournalEntry {
  id: string
  date: DateKey
  feel: string
  wentWell: string
  hard: string
  reflections: string
  questions: string
  moodTags: MoodKey[]
  sample?: boolean
  createdAt: number
}

export interface MedicationLog {
  id: string
  date: DateKey
  name: string
  dosage: string
  time: string
  status: 'taken' | 'skipped'
  sample?: boolean
}

export interface Profile {
  name: string
  age: number // 0 means not provided
  heightCm: number // 0 means not provided
  weightKg?: number
  dietaryPreference: string
  conditions: string[]
  goals: string[]
  avgCycleLength: number
  periodDuration: number
  waterGoalMl: number
  proteinTarget: number
  fibreTarget: number
  calorieTarget: number // 0 means no personal calorie reference is set
  sleepTargetHrs: number
  activityTargetMins: number
  stepTarget: number
}

export interface Settings {
  notifications: {
    dailyCheckIn: boolean
    periodReminder: boolean
    weeklyReport: boolean
  }
  privacy: {
    showGarden: boolean
    showAffirmation: boolean
    blurScores: boolean
  }
}

export interface LunaData {
  version: number
  profile: Profile
  periods: PeriodRecord[]
  meals: Meal[]
  customFoods: FoodItem[]
  logs: Record<DateKey, DailyLog>
  habits: HabitDef[]
  journal: JournalEntry[]
  savedAffirmations: string[]
  favoriteFoods: string[]
  medications: MedicationLog[]
  reportQuestions: string[]
  doctorNotes: string
  settings: Settings
  completedReports: string[] // week start keys that were marked as read
  celebrated: string[] // celebration keys already shown
  sampleLoaded: boolean
}

export function emptyNutrition(): Nutrition {
  return { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, sugar: 0, vegServings: 0, fruitServings: 0 }
}

export function emptyLog(date: DateKey): DailyLog {
  return { date, waterMl: 0, activities: [], symptoms: {}, habits: {} }
}
