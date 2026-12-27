import type { DailyLog, DateKey, LunaData, Meal, MealCategory, Nutrition, NutritionField } from './types'
import { emptyNutrition, NUTRITION_FIELDS } from './types.ts'

export const MEAL_CATEGORY_META: Record<MealCategory, { label: string; hint: string; defaultTime: string }> = {
  earlyMorning: { label: 'Early morning', hint: 'Something small on waking', defaultTime: '06:30' },
  breakfast: { label: 'Breakfast', hint: 'Break the overnight fast', defaultTime: '08:30' },
  midMorning: { label: 'Mid-morning snack', hint: 'A gentle bridge before lunch', defaultTime: '11:00' },
  lunch: { label: 'Lunch', hint: 'The main plate of the day', defaultTime: '13:00' },
  eveningSnack: { label: 'Evening snack', hint: 'A pause with tea', defaultTime: '17:00' },
  dinner: { label: 'Dinner', hint: 'Light and early is kind', defaultTime: '20:00' },
}

export const MEAL_CATEGORY_ORDER: MealCategory[] = [
  'earlyMorning',
  'breakfast',
  'midMorning',
  'lunch',
  'eveningSnack',
  'dinner',
]

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export function sumNutrition(meals: Meal[]): Nutrition {
  const total = emptyNutrition()
  for (const meal of meals) {
    total.calories += meal.nutrition.calories
    total.protein += meal.nutrition.protein
    total.carbs += meal.nutrition.carbs
    total.fat += meal.nutrition.fat
    total.fibre += meal.nutrition.fibre
    total.sugar += meal.nutrition.sugar
    total.vegServings += meal.nutrition.vegServings
    total.fruitServings += meal.nutrition.fruitServings
  }
  return {
    calories: Math.round(total.calories),
    protein: Math.round(total.protein * 10) / 10,
    carbs: Math.round(total.carbs * 10) / 10,
    fat: Math.round(total.fat * 10) / 10,
    fibre: Math.round(total.fibre * 10) / 10,
    sugar: Math.round(total.sugar * 10) / 10,
    vegServings: Math.round(total.vegServings * 100) / 100,
    fruitServings: Math.round(total.fruitServings * 100) / 100,
  }
}

export function mealsForDate(data: LunaData, date: DateKey): Meal[] {
  return data.meals
    .filter((meal) => meal.date === date)
    .sort((a, b) => {
      const order = MEAL_CATEGORY_ORDER.indexOf(a.category) - MEAL_CATEGORY_ORDER.indexOf(b.category)
      return order !== 0 ? order : a.createdAt - b.createdAt
    })
}

export function hasKnownNutritionField(
  meal: Pick<Meal, 'nutritionKnownFields'>,
  field: NutritionField,
): boolean {
  return meal.nutritionKnownFields?.includes(field) ?? false
}

export function hasCompleteNutritionData(meal: Pick<Meal, 'nutritionKnownFields'>): boolean {
  return NUTRITION_FIELDS.every((field) => hasKnownNutritionField(meal, field))
}

export function knownNutritionFieldsFromInput(
  values: Record<NutritionField, string>,
): NutritionField[] {
  return NUTRITION_FIELDS.filter((field) => values[field].trim() !== '')
}

// ---------------------------------------------------------------------------
// Meal rating (out of 10)
// ---------------------------------------------------------------------------

export interface MealRatingFactor {
  label: string
  earned: number
  max: number
  note: string
}

export interface MealRating {
  score: number // 0-10, one decimal
  hasNutritionData: boolean
  word: string
  summary: string
  factors: MealRatingFactor[]
}

export function rateMeal(meal: Pick<Meal, 'nutrition' | 'nutritionKnownFields' | 'tags' | 'name'>): MealRating {
  const n = meal.nutrition
  const tags = meal.tags ?? []
  const factors: MealRatingFactor[] = []
  const hasNutritionData = hasCompleteNutritionData(meal)
  if (!hasNutritionData) {
    return {
      score: 0,
      hasNutritionData: false,
      word: 'Nutrition details needed',
      summary: 'Add estimated nutrition details to receive a meal rating. The meal itself is not being judged.',
      factors,
    }
  }

  // Protein — 3 points
  const proteinEarned = clamp(n.protein / 20, 0, 1) * 3
  factors.push({
    label: 'Protein',
    earned: round1(proteinEarned),
    max: 3,
    note: n.protein >= 20 ? 'Strong protein' : n.protein >= 12 ? 'Decent protein' : 'Could use more protein',
  })

  // Fibre — 2 points
  const fibreEarned = clamp(n.fibre / 8, 0, 1) * 2
  factors.push({
    label: 'Fibre',
    earned: round1(fibreEarned),
    max: 2,
    note: n.fibre >= 8 ? 'Rich in fibre' : n.fibre >= 4 ? 'Some fibre' : 'Light on fibre',
  })

  // Vegetables — 1.5 points
  const vegEarned = clamp(n.vegServings, 0, 1) * 1.5
  factors.push({
    label: 'Vegetables',
    earned: round1(vegEarned),
    max: 1.5,
    note: n.vegServings >= 1 ? 'Plenty of vegetables' : n.vegServings >= 0.5 ? 'A little vegetables' : 'No vegetables in this one',
  })

  // Carbohydrate quality — 1.5 points
  let carbEarned = 1.0
  let carbNote = 'Mixed carbohydrates'
  if (tags.includes('whole-grain')) {
    carbEarned = 1.5
    carbNote = 'Whole-grain carbohydrate'
  } else if (tags.includes('high-sugar') || tags.includes('refined-carb')) {
    // A refined or sweet carbohydrate is not forbidden; this factor simply
    // rewards whole-grain choices without rewarding carbohydrate restriction.
    carbEarned = 0.8
    carbNote = tags.includes('high-sugar') ? 'Sweet carbohydrate — pairing can add balance' : 'Refined carbohydrate'
  }
  factors.push({ label: 'Carb quality', earned: carbEarned, max: 1.5, note: carbNote })

  // Added sugar — 1.5 points
  let sugarEarned = 1.5
  let sugarNote = 'Very little added sugar'
  if (n.sugar > 20) {
    sugarEarned = 0
    sugarNote = 'High added sugar'
  } else if (n.sugar > 12) {
    sugarEarned = 0.5
    sugarNote = 'Noticeable added sugar'
  } else if (n.sugar > 5) {
    sugarEarned = 1.0
    sugarNote = 'A little added sugar'
  }
  factors.push({ label: 'Added sugar', earned: sugarEarned, max: 1.5, note: sugarNote })

  // Balance — 0.5 points
  const goodProtein = proteinEarned >= 1.8
  const goodFibre = fibreEarned >= 1.2
  const goodVeg = vegEarned >= 0.75
  const lowSugar = sugarEarned >= 1.0
  let balanceEarned = 0.1
  if (goodProtein && goodFibre && goodVeg && lowSugar) balanceEarned = 0.5
  else if (goodProtein && (goodFibre || goodVeg) && lowSugar) balanceEarned = 0.35
  else if (goodProtein || (goodFibre && goodVeg)) balanceEarned = 0.2
  factors.push({
    label: 'Balance',
    earned: balanceEarned,
    max: 0.5,
    note: balanceEarned >= 0.35 ? 'Well-rounded plate' : 'Still coming together',
  })

  const raw = factors.reduce((sum, f) => sum + f.earned, 0)
  const score = Math.round(clamp(raw, 0, 10) * 10) / 10

  // A plate of whole fruit is a different kind of eating to a main meal — rate it kindly.
  const wholeFruitSnack =
    n.fruitServings >= 1 && n.calories <= 160 && n.protein < 6 && n.fibre >= 2 && n.vegServings < 0.5 && !tags.includes('high-sugar')
  if (wholeFruitSnack) {
    return {
      score: Math.round((7.5 + clamp(n.fibre / 5, 0, 1) * 1.5) * 10) / 10,
      hasNutritionData: true,
      word: 'Nourishing whole-fruit snack',
      summary:
        'Nourishing choice — whole fruit brings fibre, water and micronutrients together. Pairing it with a few nuts or curd can help it hold you longer.',
      factors,
    }
  }

  let word = 'Room to balance gently'
  if (score >= 9) word = 'Beautifully balanced'
  else if (score >= 8) word = 'Very balanced'
  else if (score >= 6.5) word = 'Good balance'
  else if (score >= 5) word = 'Decent, with room to grow'

  const strengths: string[] = []
  if (goodProtein) strengths.push('good protein')
  if (n.fibre >= 6) strengths.push('good fibre')
  if (goodVeg) strengths.push('plenty of vegetables')
  else if (n.vegServings >= 0.5) strengths.push('some vegetables')
  if (tags.includes('whole-grain')) strengths.push('whole grains')
  if (n.sugar <= 5) strengths.push('little added sugar')
  if (tags.includes('fermented')) strengths.push('gut-friendly fermented food')

  const growth: string[] = []
  if (n.vegServings < 1) growth.push('Adding vegetables would make this meal more balanced.')
  if (n.protein < 12) growth.push('A little more protein — eggs, dal, curd or paneer — would help it keep you full.')
  if (n.fibre < 4) growth.push('Some extra fibre, like a vegetable or a bowl of dal, would round it out.')
  if (n.sugar > 12) growth.push('Pairing something sweet with protein or nuts can soften the sugar hit.')
  if (tags.includes('refined-carb') && !tags.includes('whole-grain')) growth.push('Swapping in a whole grain would slow the energy release.')
  if (n.calories > 0 && n.calories < 150 && growth.length === 0) growth.push('It is a light plate — a small protein addition could help it hold you longer.')

  const strengthText = strengths.length
    ? strengths.slice(0, 3).join(', ').replace(/,([^,]*)$/, ' and$1')
    : 'It is a gentle start'

  const summary = `${word} — ${strengthText}. ${growth.slice(0, 2).join(' ') || 'Keep listening to how it makes you feel.'}`

  return { score, hasNutritionData: true, word, summary, factors }
}

// ---------------------------------------------------------------------------
// Daily food score (out of 100)
// ---------------------------------------------------------------------------

export interface FoodScorePart {
  key: string
  label: string
  score: number
  max: number
  detail: string
}

export interface DailyFoodScore {
  date: DateKey
  score: number
  provisional: boolean
  missing: string[]
  parts: FoodScorePart[]
  hasData: boolean
  mealsCount: number
  avgMealRating: number | null
  totals: Nutrition
  word: string
}

export function getDailyFoodScore(data: LunaData, date: DateKey): DailyFoodScore {
  const meals = mealsForDate(data, date)
  const completeMeals = meals.filter(hasCompleteNutritionData)
  const totals = sumNutrition(completeMeals)
  const log: DailyLog | undefined = data.logs[date]
  const targets = data.profile
  const hasData = meals.length > 0
  const ratedMealCount = meals.filter((meal) => rateMeal(meal).hasNutritionData).length

  // 1. Meal balance — 30 points (average rating of logged meals)
  const ratings = meals.map((meal) => rateMeal(meal)).filter((rating) => rating.hasNutritionData).map((rating) => rating.score)
  const avgMealRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null
  const balanceScore = avgMealRating === null ? 0 : (avgMealRating / 10) * 30
  const balancePart: FoodScorePart = {
    key: 'balance',
    label: 'Meal balance',
    score: round1(balanceScore),
    max: 30,
    detail: avgMealRating === null ? 'Add nutrition details to rate logged meals' : `Average meal rating ${round1(avgMealRating)}/10 across ${ratings.length} rated meal${ratings.length === 1 ? '' : 's'}`,
  }

  // 2. Protein — 20 points
  const proteinTarget = Math.max(1, targets.proteinTarget)
  const proteinScore = clamp(totals.protein / proteinTarget, 0, 1) * 20
  const proteinPart: FoodScorePart = {
    key: 'protein',
    label: 'Protein',
    score: round1(proteinScore),
    max: 20,
    detail: `${round1(totals.protein)}g of your ${proteinTarget}g target`,
  }

  // 3. Fibre & vegetables — 20 points (12 fibre + 8 vegetables)
  const fibreTarget = Math.max(1, targets.fibreTarget)
  const fibrePiece = clamp(totals.fibre / fibreTarget, 0, 1) * 12
  const vegPiece = clamp(totals.vegServings / 2, 0, 1) * 8
  const fibrePart: FoodScorePart = {
    key: 'fibre',
    label: 'Fibre & vegetables',
    score: round1(fibrePiece + vegPiece),
    max: 20,
    detail: `${round1(totals.fibre)}g fibre (${Math.round(fibrePiece)}/12) · ${round1(totals.vegServings)} servings of vegetables (${Math.round(vegPiece)}/8)`,
  }

  // 4. Hydration — 10 points
  const water = log?.waterMl ?? 0
  const waterTarget = Math.max(1, targets.waterGoalMl)
  const hydrationScore = clamp(water / waterTarget, 0, 1) * 10
  const hydrationPart: FoodScorePart = {
    key: 'hydration',
    label: 'Hydration',
    score: round1(hydrationScore),
    max: 10,
    detail: water > 0 ? `${water}ml of ${waterTarget}ml` : 'No water logged yet',
  }

  // 5. Fruit — 10 points (2 servings is the gentle aim)
  let fruitScore = 10
  if (totals.fruitServings < 0.5) fruitScore = 0
  else if (totals.fruitServings < 1) fruitScore = 4
  else if (totals.fruitServings < 1.5) fruitScore = 7
  else if (totals.fruitServings < 2) fruitScore = 9
  const fruitPart: FoodScorePart = {
    key: 'fruit',
    label: 'Whole fruit',
    score: fruitScore,
    max: 10,
    detail: `${round1(totals.fruitServings)} of 2 servings`,
  }

  // 6. Added sugar & ultra-processed awareness — 10 points
  const sweetMeals = meals.filter((m) => m.tags?.includes('high-sugar')).length
  const sugarOver = Math.max(0, totals.sugar - 25)
  const sugarScore = clamp(10 - sugarOver * 0.25 - sweetMeals * 1.5, 0, 10)
  const sugarPart: FoodScorePart = {
    key: 'sugar',
    label: 'Added sugar awareness',
    score: round1(sugarScore),
    max: 10,
    detail:
      totals.sugar <= 25
        ? `${round1(totals.sugar)}g added sugar — within the gentle 25g guide`
        : `${round1(totals.sugar)}g added sugar — above the gentle 25g guide${sweetMeals ? `, ${sweetMeals} sweet or fried item${sweetMeals === 1 ? '' : 's'}` : ''}`,
  }

  const parts = [balancePart, proteinPart, fibrePart, hydrationPart, fruitPart, sugarPart]
  const score = Math.round(parts.reduce((sum, p) => sum + p.score, 0))

  const missing: string[] = []
  if (meals.length < 3) missing.push('More meal entries')
  if (!log || log.waterMl <= 0) missing.push('Water intake')
  if (ratedMealCount < meals.length) missing.push('Meal nutrition details')
  const provisional = hasData && missing.length > 0

  let word = 'A fresh page'
  if (!hasData) word = 'A fresh page'
  else if (provisional) word = 'In progress — incomplete log'
  else if (score >= 85) word = 'Beautifully nourishing'
  else if (score >= 70) word = 'Steady and balanced'
  else if (score >= 50) word = 'A good base to build on'
  else word = 'Gentle room to grow'

  return {
    date,
    score,
    provisional,
    missing,
    parts,
    hasData,
    mealsCount: meals.length,
    avgMealRating: avgMealRating === null ? null : round1(avgMealRating),
    totals,
    word,
  }
}

export function mealCategoryTotals(meals: Meal[]): Record<MealCategory, Meal[]> {
  const grouped = {
    earlyMorning: [],
    breakfast: [],
    midMorning: [],
    lunch: [],
    eveningSnack: [],
    dinner: [],
  } as Record<MealCategory, Meal[]>
  for (const meal of meals) grouped[meal.category].push(meal)
  return grouped
}

export function ratingTone(score: number): 'good' | 'ok' | 'watch' {
  if (score >= 7) return 'good'
  if (score >= 5) return 'ok'
  return 'watch'
}
