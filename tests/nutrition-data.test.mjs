import assert from 'node:assert/strict'
import test from 'node:test'
import { createEmptyData, sanitizeWellnessData } from '../lib/data.ts'
import { lastNDays } from '../lib/date.ts'
import { getPatterns, getWeekSummary } from '../lib/health.ts'
import { getDailyFoodScore, knownNutritionFieldsFromInput, rateMeal } from '../lib/nutrition.ts'
import { NUTRITION_FIELDS } from '../lib/types.ts'

const completeFields = [...NUTRITION_FIELDS]

function makeMeal(date, nutrition = {}, nutritionKnownFields = completeFields) {
  return {
    id: `meal-${date}`,
    date,
    category: 'lunch',
    name: 'Test meal',
    portion: '1 serving',
    time: '12:00',
    ingredients: '',
    cookingMethod: 'Home-cooked',
    source: 'homemade',
    nutrition: {
      calories: 400,
      protein: 20,
      carbs: 40,
      fat: 10,
      fibre: 8,
      sugar: 5,
      vegServings: 1,
      fruitServings: 0.5,
      ...nutrition,
    },
    nutritionKnownFields,
    hunger: 3,
    fullness: 3,
    notes: '',
    tags: [],
    createdAt: 1,
  }
}

test('partially entered meal nutrition is not rated and makes the daily score provisional', () => {
  const meal = makeMeal('2026-12-26', { protein: 25 }, ['protein'])
  const rating = rateMeal(meal)

  assert.equal(rating.hasNutritionData, false)
  assert.equal(rating.factors.length, 0)

  const data = createEmptyData()
  data.meals = [meal]
  const daily = getDailyFoodScore(data, meal.date)
  assert.equal(daily.provisional, true)
  assert.equal(daily.avgMealRating, null)
  assert.ok(daily.missing.includes('Meal nutrition details'))
})

test('explicit zero values count as known nutrition values', () => {
  const zeroNutrition = Object.fromEntries(NUTRITION_FIELDS.map((field) => [field, 0]))
  const meal = makeMeal('2026-12-26', zeroNutrition, completeFields)
  const rating = rateMeal(meal)
  const sanitized = sanitizeWellnessData({ ...createEmptyData(), meals: [meal] }).meals[0]

  assert.equal(rating.hasNutritionData, true)
  assert.ok(rating.factors.length > 0)
  assert.deepEqual(sanitized.nutritionKnownFields, completeFields)
  assert.equal(sanitized.nutrition.protein, 0)
})

test('blank nutrition inputs are unknown while an entered zero is known', () => {
  const values = Object.fromEntries(NUTRITION_FIELDS.map((field) => [field, '']))
  values.protein = '0'

  assert.deepEqual(knownNutritionFieldsFromInput(values), ['protein'])
})

test('legacy nutrition numbers are preserved without inferring which zero values were entered', () => {
  const historical = makeMeal('2026-12-20', { calories: 0, protein: 18 })
  delete historical.nutritionKnownFields
  const sanitized = sanitizeWellnessData({ ...createEmptyData(), meals: [historical] })
  const saved = sanitized.meals[0]

  assert.deepEqual(saved.nutrition, historical.nutrition)
  assert.equal(saved.nutritionKnownFields, undefined)
  assert.equal(rateMeal(saved).hasNutritionData, false)
})

test('meal comparisons exclude a day when the compared nutrient is unknown', () => {
  const data = createEmptyData()
  const dates = lastNDays(9, '2026-12-26')

  for (let index = 0; index < 6; index += 1) {
    const high = index >= 3
    const date = dates[index]
    data.meals.push(
      makeMeal(
        date,
        {
          sugar: high ? 35 : 5,
          fibre: high ? 25 : 10,
          protein: high ? 60 : 10,
        },
      ),
    )
    data.logs[date] = { symptoms: { fatigue: 4, bloating: 4 } }
  }

  const missingSugarDate = dates[6]
  data.meals.push(
    makeMeal(
      missingSugarDate,
      { sugar: 40, fibre: 25, protein: 60 },
      completeFields.filter((field) => field !== 'sugar'),
    ),
  )
  const missingFibreDate = dates[7]
  data.meals.push(
    makeMeal(
      missingFibreDate,
      { sugar: 5, fibre: 10, protein: 10 },
      completeFields.filter((field) => field !== 'fibre'),
    ),
  )
  const missingProteinDate = dates[8]
  data.meals.push(
    makeMeal(
      missingProteinDate,
      { sugar: 5, fibre: 25, protein: 60 },
      completeFields.filter((field) => field !== 'protein'),
    ),
  )
  for (const date of dates.slice(6)) {
    data.meals[data.meals.length - 1].hunger = 4
    data.logs[date] = { symptoms: { fatigue: 4, bloating: 4 } }
  }

  const patterns = new Map(getPatterns(data, 30, '2026-12-26').map((pattern) => [pattern.id, pattern]))
  const sugar = patterns.get('sugar-energy')
  const fibre = patterns.get('fibre-bloating')
  const protein = patterns.get('protein-hunger')

  assert.deepEqual(sugar.groups.map((group) => group.count), [3, 5])
  assert.deepEqual(fibre.groups.map((group) => group.count), [3, 5])
  assert.deepEqual(protein.groups.map((group) => group.count), [4, 4])
})

test('weekly nutrition averages use only days with complete meal nutrition', () => {
  const data = createEmptyData()
  const dates = lastNDays(7, '2026-12-26')
  data.meals = [
    makeMeal(dates[0], { calories: 200, protein: 20, fibre: 4 }),
    makeMeal(dates[1], { calories: 600, protein: 60, fibre: 20 }),
    makeMeal(
      dates[2],
      { calories: 20_000, protein: 1000, fibre: 500 },
      completeFields.filter((field) => field !== 'sugar'),
    ),
  ]

  const summary = getWeekSummary(data, '2026-12-26')

  assert.equal(summary.avgProtein, 40)
  assert.equal(summary.avgFibre, 12)
  assert.equal(summary.avgCalories, 400)
  assert.equal(summary.avgFoodScore, null)
})
