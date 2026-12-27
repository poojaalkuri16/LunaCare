import { FOOD_LIBRARY, type FoodItem } from './foods.ts'
import { mealsForDate, MEAL_CATEGORY_META, sumNutrition } from './nutrition.ts'
import type { DateKey, LunaData, MealCategory } from './types.ts'

export interface Recommendation {
  food: FoodItem
  reason: string
  score: number
}

export function categoryForTime(hour: number = new Date().getHours()): MealCategory {
  if (hour < 8) return 'earlyMorning'
  if (hour < 11) return 'breakfast'
  if (hour < 12) return 'midMorning'
  if (hour < 15) return 'lunch'
  if (hour < 18) return 'eveningSnack'
  return 'dinner'
}

export function recommendFoods(
  data: LunaData,
  date: DateKey,
  slot: MealCategory,
  ingredientsInput = '',
  limit = 3,
): Recommendation[] {
  const meals = mealsForDate(data, date)
  const totals = sumNutrition(meals)
  const profile = data.profile
  const log = data.logs[date]

  const gaps = {
    protein: totals.protein < profile.proteinTarget * 0.7,
    fibre: totals.fibre < profile.fibreTarget * 0.65,
    veg: totals.vegServings < 1.5,
    fruit: totals.fruitServings < 1.5,
  }
  const loggedIds = new Set(meals.map((meal) => meal.foodId).filter(Boolean) as string[])
  const tokens = [...new Set(
    ingredientsInput
      .split(',')
      .map((token) => token.trim().toLowerCase())
      .filter(Boolean),
  )]
  const allowsNonVeg = profile.dietaryPreference.toLowerCase().includes('non')
  const bloating = (log?.symptoms?.bloating ?? 0) >= 2
  const highStress = (log?.stress ?? 0) >= 4

  const foods = [...FOOD_LIBRARY, ...data.customFoods]
  const scored = foods.filter(
    (food) => food.mealSlots.includes(slot) && (allowsNonVeg || food.diet !== 'nonveg'),
  ).map((food) => {
    let score = 0
    const reasons: string[] = []
    const prepMinutes = food.prepMinutes ?? 0
    const matchedIngredients = food.ingredients.filter((ingredient) =>
      tokens.some((token) => ingredient.toLowerCase().includes(token)),
    )
    const matchedInputCount = tokens.filter((token) =>
      food.ingredients.some((ingredient) => ingredient.toLowerCase().includes(token)),
    ).length

    if (tokens.length && matchedIngredients.length > 0) {
      score += matchedInputCount * 4
      reasons.push(`contains ${matchedIngredients.join(' and ')}`)
    }
    if (gaps.protein && food.nutrition.protein >= 12) {
      score += 3
      reasons.push(`adds about ${Math.round(food.nutrition.protein)}g of protein`)
    }
    if (gaps.fibre && food.nutrition.fibre >= 5) {
      score += 3
      reasons.push(`brings ${Math.round(food.nutrition.fibre)}g of fibre`)
    }
    if (gaps.veg && food.nutrition.vegServings >= 0.75) {
      score += 2
      reasons.push('brings a serving of vegetables')
    }
    if (gaps.fruit && food.nutrition.fruitServings >= 1) {
      score += 2
      reasons.push('brings whole fruit')
    }
    if (loggedIds.has(food.id)) score -= 4
    if (bloating && food.tags.includes('gentle-digestion')) {
      score += 1.5
      reasons.push('is gentle on a bloated tummy')
    }
    if (highStress && prepMinutes <= 15) score += 0.6
    if (prepMinutes <= 15) score += 0.8
    if (food.tags.includes('high-sugar')) score -= 2
    if (food.tags.includes('protein-rich')) score += 0.4

    return { food, score, reasons, matchedIngredients, matchedInputCount }
  })

  const eligible = tokens.length ? scored.filter((item) => item.matchedInputCount > 0) : scored
  eligible.sort(
    (a, b) =>
      b.matchedInputCount - a.matchedInputCount ||
      b.score - a.score ||
      (a.food.prepMinutes ?? 0) - (b.food.prepMinutes ?? 0),
  )
  const top = eligible.slice(0, limit)
  const slotLabel = MEAL_CATEGORY_META[slot].label.toLowerCase()

  return top.map(({ food, reasons, score }) => ({
    food,
    score,
    reason:
      reasons.length > 0
        ? `Chosen because it ${reasons.slice(0, 2).join(' and ')}.`
        : `A balanced, easy choice for ${slotLabel}.`,
  }))
}

export function gapsSummary(data: LunaData, date: DateKey): { key: string; label: string; met: boolean }[] {
  const totals = sumNutrition(mealsForDate(data, date))
  const p = data.profile
  return [
    { key: 'protein', label: `Protein ${Math.round((totals.protein / Math.max(1, p.proteinTarget)) * 100)}%`, met: totals.protein >= p.proteinTarget * 0.85 },
    { key: 'fibre', label: `Fibre ${Math.round((totals.fibre / Math.max(1, p.fibreTarget)) * 100)}%`, met: totals.fibre >= p.fibreTarget * 0.85 },
    { key: 'veg', label: `Vegetables ${Math.min(2, totals.vegServings)}/2`, met: totals.vegServings >= 2 },
    { key: 'fruit', label: `Fruit ${Math.min(2, totals.fruitServings)}/2`, met: totals.fruitServings >= 1.5 },
  ]
}
