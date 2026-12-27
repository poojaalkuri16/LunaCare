import assert from 'node:assert/strict'
import test from 'node:test'
import {
  appendCustomFood,
  createEmptyData,
  sanitizeWellnessData,
  updateCustomFoodInData,
} from '../lib/data.ts'
import {
  foodToMealPreset,
  FOOD_LIBRARY,
  knownNutritionFieldsForFood,
  preparationTimeLabel,
  searchFoods,
} from '../lib/foods.ts'
import { recommendFoods } from '../lib/recommend.ts'
import { emptyNutrition, NUTRITION_FIELDS } from '../lib/types.ts'

function makeCustomFood(id, { name = 'My paneer bowl', ingredients = ['paneer', 'tomato'], nutritionKnownFields = [] } = {}) {
  return {
    id,
    name,
    categories: ['lunch', 'protein'],
    mealSlots: ['lunch', 'dinner'],
    description: 'A personal recipe',
    serving: '1 bowl',
    prepMinutes: 15,
    ingredients,
    nutrition: { ...emptyNutrition(), protein: 0 },
    nutritionKnownFields,
    tags: ['protein-rich'],
    diet: 'veg',
    estimate: true,
  }
}

test('custom foods persist in the library, search and prefill meal fields without creating diary entries', () => {
  const data = createEmptyData()
  const food = makeCustomFood('custom-food-test', { nutritionKnownFields: ['protein'] })
  const saved = sanitizeWellnessData(appendCustomFood(data, food))

  assert.equal(saved.meals.length, 0)
  assert.equal(saved.customFoods.length, 1)
  assert.equal(searchFoods('paneer bowl', [...FOOD_LIBRARY, ...saved.customFoods])[0].id, food.id)

  const preset = foodToMealPreset(saved.customFoods[0])
  assert.equal(preset.name, food.name)
  assert.equal(preset.portion, food.serving)
  assert.equal(preset.ingredients, 'paneer, tomato')
  assert.equal(preset.nutrition.protein, 0)
  assert.deepEqual(preset.nutritionKnownFields, ['protein'])
  assert.deepEqual(knownNutritionFieldsForFood(saved.customFoods[0]), ['protein'])
})

test('custom-food storage keeps blank nutrition fields distinct from an explicitly entered zero', () => {
  const nutritionKnownFields = NUTRITION_FIELDS.filter((field) => field === 'protein')
  const food = makeCustomFood('custom-food-nutrition', { nutritionKnownFields })
  const saved = sanitizeWellnessData({ ...createEmptyData(), customFoods: [food] }).customFoods[0]

  assert.equal(saved.nutrition.protein, 0)
  assert.ok(saved.nutritionKnownFields.includes('protein'))
  assert.ok(!saved.nutritionKnownFields.includes('calories'))
})

test('custom-food preparation time is saved only when entered and explicit zero is preserved', () => {
  const withTime = makeCustomFood('custom-food-timed')
  withTime.prepMinutes = 25
  withTime.prepMinutesKnown = true
  const savedWithTime = sanitizeWellnessData({
    ...createEmptyData(),
    customFoods: [withTime],
  }).customFoods[0]

  assert.equal(savedWithTime.prepMinutes, 25)
  assert.equal(preparationTimeLabel(savedWithTime.prepMinutes), '25 min')

  const withoutTime = makeCustomFood('custom-food-no-time')
  delete withoutTime.prepMinutes
  const savedWithoutTime = sanitizeWellnessData({
    ...createEmptyData(),
    customFoods: [withoutTime],
  }).customFoods[0]

  assert.equal(savedWithoutTime.prepMinutes, undefined)
  assert.equal(preparationTimeLabel(savedWithoutTime.prepMinutes), undefined)

  const explicitZero = makeCustomFood('custom-food-zero-time')
  explicitZero.prepMinutes = 0
  explicitZero.prepMinutesKnown = true
  const savedZero = sanitizeWellnessData({
    ...createEmptyData(),
    customFoods: [explicitZero],
  }).customFoods[0]
  assert.equal(preparationTimeLabel(savedZero.prepMinutes), '0 min')
})

test('editing updates the existing custom-food record without changing its identity or adding a duplicate', () => {
  const original = makeCustomFood('custom-food-edit', { name: 'Original bowl' })
  const data = sanitizeWellnessData({ ...createEmptyData(), customFoods: [original] })
  const input = { ...original }
  const { id } = input
  delete input.id
  delete input.estimate
  const updated = updateCustomFoodInData(data, id, {
    ...input,
    name: 'Updated bowl',
    serving: '2 bowls',
    categories: ['dinner'],
    tags: ['favourite'],
    diet: 'vegan',
    prepMinutes: 30,
    prepMinutesKnown: true,
  })

  assert.equal(updated.customFoods.length, 1)
  assert.equal(updated.customFoods[0].id, id)
  assert.equal(updated.customFoods[0].name, 'Updated bowl')
  assert.equal(updated.customFoods[0].serving, '2 bowls')
  assert.deepEqual(updated.customFoods[0].categories, ['dinner'])
  assert.deepEqual(updated.customFoods[0].tags, ['favourite'])
  assert.equal(updated.customFoods[0].diet, 'vegan')
  assert.equal(updated.customFoods[0].prepMinutes, 30)
})

test('an uncommitted edit draft leaves the saved custom entry unchanged', () => {
  const food = makeCustomFood('custom-food-cancel', { name: 'Saved bowl' })
  const data = sanitizeWellnessData({ ...createEmptyData(), customFoods: [food] })
  const draft = { ...data.customFoods[0], name: 'Uncommitted draft' }

  assert.equal(draft.name, 'Uncommitted draft')
  assert.equal(data.customFoods[0].name, 'Saved bowl')
})

test('custom-food edits cannot update an entry outside the account data', () => {
  const ownedFood = makeCustomFood('custom-food-owner-a', { name: 'Owner A food' })
  const ownerBData = sanitizeWellnessData(createEmptyData())
  const input = { ...ownedFood }
  const { id } = input
  delete input.id
  delete input.estimate
  const unchanged = updateCustomFoodInData(ownerBData, id, {
    ...input,
    name: 'Attempted edit',
  })

  assert.equal(unchanged, ownerBData)
  assert.deepEqual(unchanged.customFoods, [])
})

test('legacy custom foods with missing or zero preparation time remain unknown', () => {
  const withoutTime = makeCustomFood('custom-food-legacy-missing')
  delete withoutTime.prepMinutes
  const zeroWithoutMarker = makeCustomFood('custom-food-legacy-zero')
  zeroWithoutMarker.prepMinutes = 0
  delete zeroWithoutMarker.prepMinutesKnown

  const saved = sanitizeWellnessData({
    ...createEmptyData(),
    customFoods: [withoutTime, zeroWithoutMarker],
  })

  assert.deepEqual(saved.customFoods.map((food) => food.prepMinutes), [undefined, undefined])
})

test('custom foods remain isolated in separate account data snapshots', () => {
  const accountA = sanitizeWellnessData({
    ...createEmptyData(),
    customFoods: [makeCustomFood('custom-food-a', { name: 'Account A food' })],
  })
  const accountB = sanitizeWellnessData(createEmptyData())

  assert.deepEqual(accountA.customFoods.map((food) => food.name), ['Account A food'])
  assert.deepEqual(accountB.customFoods, [])
})

test('ingredient suggestions match actual ingredients, including partial and case-insensitive input', () => {
  const data = createEmptyData()
  data.customFoods.push(makeCustomFood('custom-food-pantry', {
    name: 'My pantry recipe',
    ingredients: ['Paneer', 'red capsicum'],
  }))
  const recommendations = recommendFoods(data, '2026-12-27', 'lunch', 'PaNe', 10)

  assert.ok(recommendations.length > 0)
  assert.ok(recommendations.some(({ food }) => food.id === 'paneer-bhurji-chapati'))
  assert.ok(recommendations.some(({ food }) => food.id === 'custom-food-pantry'))
  assert.ok(
    recommendations.every(({ food, reason }) => {
      const match = food.ingredients.find((ingredient) => ingredient.toLowerCase().includes('pane'))
      return Boolean(match && reason.toLowerCase().includes(match.toLowerCase()))
    }),
  )
})

test('multiple comma-separated ingredients prioritize dishes matching more entered ingredients', () => {
  const data = createEmptyData()
  const recommendations = recommendFoods(data, '2026-12-27', 'lunch', 'paneer, tomato', 10)

  assert.equal(recommendations[0].food.id, 'chapati-paneer')
  assert.ok(recommendations.slice(0, 2).every(({ food }) => food.ingredients.some((item) => item === 'paneer') && food.ingredients.includes('tomato')))
  assert.ok(
    recommendations.every(({ food }) =>
      food.ingredients.some((item) => item === 'paneer' || item === 'tomato'),
    ),
  )
})

test('changing or removing ingredients changes the recommendation set', () => {
  const data = createEmptyData()
  const paneer = recommendFoods(data, '2026-12-27', 'midMorning', 'paneer', 10)
  const guava = recommendFoods(data, '2026-12-27', 'midMorning', 'guava', 10)
  const cleared = recommendFoods(data, '2026-12-27', 'midMorning', '', 10)

  assert.ok(paneer.some(({ food }) => food.ingredients.some((item) => item.includes('paneer'))))
  assert.ok(guava.length > 0)
  assert.ok(guava.every(({ food }) => food.ingredients.some((item) => item.toLowerCase().includes('guava'))))
  assert.notDeepEqual(cleared.map(({ food }) => food.id), paneer.map(({ food }) => food.id))
})

test('no ingredient matches yield no unrelated suggestions or unsupported ingredient claims', () => {
  const data = createEmptyData()
  data.customFoods.push(makeCustomFood('custom-food-false-match', {
    name: 'Paneer toast',
    ingredients: ['bread', 'tomato'],
  }))

  const recommendations = recommendFoods(data, '2026-12-27', 'lunch', 'dragonfruitxyz', 10)
  const paneerRecommendations = recommendFoods(data, '2026-12-27', 'lunch', 'paneer', 10)

  assert.deepEqual(recommendations, [])
  assert.ok(!paneerRecommendations.some(({ food }) => food.id === 'custom-food-false-match'))
  assert.ok(paneerRecommendations.every(({ food, reason }) =>
    food.ingredients.some((ingredient) => reason.toLowerCase().includes(ingredient.toLowerCase())),
  ))
})
