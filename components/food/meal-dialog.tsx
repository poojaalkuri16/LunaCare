'use client'

import { Camera, Search, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Chip } from '@/components/common'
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
import { addDaysKey, formatMedium, todayKey } from '@/lib/date'
import { readFileAsDataUrl } from '@/lib/export'
import { FOOD_LIBRARY, knownNutritionFieldsForFood, searchFoods, type FoodItem } from '@/lib/foods'
import {
  knownNutritionFieldsFromInput,
  MEAL_CATEGORY_META,
  MEAL_CATEGORY_ORDER,
  rateMeal,
} from '@/lib/nutrition'
import { categoryForTime } from '@/lib/recommend'
import { useLuna } from '@/lib/store'
import type { DateKey, Meal, MealCategory, MealSource, Nutrition, NutritionField } from '@/lib/types'
import { cn } from '@/lib/utils'

const HUNGER_WORDS = ['Not hungry', 'A little', 'Ready to eat', 'Quite hungry', 'Very hungry']
const FULLNESS_WORDS = ['Still hungry', 'A bit peckish', 'Comfortable', 'Satisfied', 'Very full']
const COOKING_METHODS = ['Home-cooked', 'Steamed', 'Sautéed', 'Simmered', 'Grilled', 'Raw', 'Baked', 'Fried']

function inferTags(name: string, ingredients: string): string[] {
  const text = `${name} ${ingredients}`.toLowerCase()
  const tags: string[] = []
  if (/(ragi|millet|oats|whole wheat|chapati|brown rice|mudde|dalia|quinoa)/.test(text)) tags.push('whole-grain')
  if (/(white rice|maida|naan|puri|bread|rava|semolina)/.test(text)) tags.push('refined-carb')
  if (/(curd|yogurt|paneer|milk|cheese|ghee|butter)/.test(text)) tags.push('dairy')
  if (/(sweet|sugar|jaggery|chikki|mysore pak|laddu|halwa|cake|ice cream)/.test(text)) tags.push('high-sugar')
  if (/(dal|chana|rajma|moong|egg|chicken|fish|paneer|curd)/.test(text)) tags.push('protein-rich')
  if (/(palya|sabzi|salad|vegetable|spinach|palak|beans|carrot|gobi)/.test(text)) tags.push('fibre-rich')
  return Array.from(new Set(tags))
}

function num(value: string): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) return 0
  return Math.round(parsed * 100) / 100
}

interface FormState {
  category: MealCategory
  name: string
  portion: string
  time: string
  ingredients: string
  cookingMethod: string
  source: MealSource
  calories: string
  protein: string
  carbs: string
  fat: string
  fibre: string
  sugar: string
  vegServings: string
  fruitServings: string
  originalNutrition?: Nutrition
  hunger: number
  fullness: number
  notes: string
  photo?: string
  tags: string[]
  foodId?: string
}

function emptyForm(category: MealCategory): FormState {
  return {
    category,
    name: '',
    portion: '',
    time: MEAL_CATEGORY_META[category].defaultTime,
    ingredients: '',
    cookingMethod: 'Home-cooked',
    source: 'homemade',
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
    fibre: '',
    sugar: '',
    vegServings: '',
    fruitServings: '',
    hunger: 3,
    fullness: 3,
    notes: '',
    tags: [],
  }
}

function fromMeal(meal: Meal): FormState {
  const knownFields = meal.nutritionKnownFields ?? []
  const value = (field: NutritionField) => (knownFields.includes(field) ? String(meal.nutrition[field]) : '')
  return {
    category: meal.category,
    name: meal.name,
    portion: meal.portion,
    time: meal.time,
    ingredients: meal.ingredients,
    cookingMethod: meal.cookingMethod,
    source: meal.source,
    calories: value('calories'),
    protein: value('protein'),
    carbs: value('carbs'),
    fat: value('fat'),
    fibre: value('fibre'),
    sugar: value('sugar'),
    vegServings: value('vegServings'),
    fruitServings: value('fruitServings'),
    originalNutrition: meal.nutrition,
    hunger: meal.hunger || 3,
    fullness: meal.fullness || 3,
    notes: meal.notes,
    photo: meal.photo,
    tags: meal.tags ?? [],
    foodId: meal.foodId,
  }
}

function fromFood(food: FoodItem, current: FormState): FormState {
  const knownFields = knownNutritionFieldsForFood(food)
  const value = (field: NutritionField, number: number) => (knownFields.includes(field) ? String(number) : '')
  return {
    ...current,
    name: food.name,
    portion: food.serving,
    ingredients: food.ingredients.join(', '),
    cookingMethod: 'Home-cooked',
    calories: value('calories', food.nutrition.calories),
    protein: value('protein', food.nutrition.protein),
    carbs: value('carbs', food.nutrition.carbs),
    fat: value('fat', food.nutrition.fat),
    fibre: value('fibre', food.nutrition.fibre),
    sugar: value('sugar', food.nutrition.sugar),
    vegServings: value('vegServings', food.nutrition.vegServings),
    fruitServings: value('fruitServings', food.nutrition.fruitServings),
    originalNutrition: undefined,
    tags: [...food.tags],
    foodId: food.id,
  }
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm transition-colors',
              value === option.value
                ? 'border-plum bg-plum text-primary-foreground'
                : 'border-border bg-card text-foreground/75 hover:bg-muted',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function MealDialog({
  open,
  onOpenChange,
  date,
  meal,
  preset,
  defaultCategory,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  date: DateKey
  meal?: Meal | null
  preset?: Partial<Meal> | null
  defaultCategory?: MealCategory
}) {
  const { addMeal, updateMeal, data } = useLuna()
  const foods = useMemo(() => [...FOOD_LIBRARY, ...data.customFoods], [data.customFoods])
  const [form, setForm] = useState<FormState>(() => emptyForm(defaultCategory ?? categoryForTime()))
  const [libQuery, setLibQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setLibQuery('')
    if (meal) {
      setForm(fromMeal(meal))
      return
    }
    const base = emptyForm(defaultCategory ?? categoryForTime())
    if (preset) {
      setForm({
        ...base,
        ...(preset.category ? { category: preset.category } : {}),
        name: preset.name ?? base.name,
        portion: preset.portion ?? base.portion,
        ingredients: preset.ingredients ?? base.ingredients,
        foodId: preset.foodId,
        tags: preset.tags ?? base.tags,
        ...(preset.nutrition
          ? {
                calories: preset.nutritionKnownFields?.includes('calories') ? String(preset.nutrition.calories) : '',
                protein: preset.nutritionKnownFields?.includes('protein') ? String(preset.nutrition.protein) : '',
                carbs: preset.nutritionKnownFields?.includes('carbs') ? String(preset.nutrition.carbs) : '',
                fat: preset.nutritionKnownFields?.includes('fat') ? String(preset.nutrition.fat) : '',
                fibre: preset.nutritionKnownFields?.includes('fibre') ? String(preset.nutrition.fibre) : '',
                sugar: preset.nutritionKnownFields?.includes('sugar') ? String(preset.nutrition.sugar) : '',
                vegServings: preset.nutritionKnownFields?.includes('vegServings')
                  ? String(preset.nutrition.vegServings)
                  : '',
                fruitServings: preset.nutritionKnownFields?.includes('fruitServings')
                  ? String(preset.nutrition.fruitServings)
                  : '',
            }
          : {}),
      })
      return
    }
    setForm(base)
    // Only re-initialise when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, meal, preset, defaultCategory])

  const nutrition: Nutrition = useMemo(
    () => ({
      calories: num(form.calories),
      protein: num(form.protein),
      carbs: num(form.carbs),
      fat: num(form.fat),
      fibre: num(form.fibre),
      sugar: num(form.sugar),
      vegServings: num(form.vegServings),
      fruitServings: num(form.fruitServings),
    }),
    [form.calories, form.protein, form.carbs, form.fat, form.fibre, form.sugar, form.vegServings, form.fruitServings],
  )
  const nutritionKnownFields = useMemo(
    () => knownNutritionFieldsFromInput(form),
    [form.calories, form.protein, form.carbs, form.fat, form.fibre, form.sugar, form.vegServings, form.fruitServings],
  )

  const rating = useMemo(
    () => rateMeal({ nutrition, nutritionKnownFields, tags: form.tags, name: form.name }),
    [nutrition, nutritionKnownFields, form.tags, form.name],
  )

  const libraryResults = useMemo(() => {
    if (libQuery.trim().length < 2) return []
    return searchFoods(libQuery, foods).slice(0, 5)
  }, [libQuery, foods])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    if (error) setError(null)
  }

  const handleCategoryChange = (category: MealCategory) => {
    setForm((current) => ({
      ...current,
      category,
      time: MEAL_CATEGORY_META[category].defaultTime,
    }))
  }

  const handlePhoto = async (file: File | undefined) => {
    if (!file) return
    try {
      const dataUrl = await readFileAsDataUrl(file)
      update('photo', dataUrl)
    } catch (photoError) {
      toast.error(photoError instanceof Error ? photoError.message : 'Could not add that photo.')
    }
  }

  const handleSave = () => {
    const name = form.name.trim()
    if (!name) {
      setError('Please give this meal a name.')
      return
    }
    if (nutrition.calories > 5000 || nutrition.protein > 300 || nutrition.carbs > 800 || nutrition.fibre > 150) {
      setError('Those nutrition numbers look unusually high — please check them.')
      return
    }
    if (form.time && !/^\d{2}:\d{2}$/.test(form.time)) {
      setError('Please choose a valid meal time.')
      return
    }
    const ingredients = form.ingredients.trim()
    const tags = form.tags.length > 0 ? form.tags : inferTags(name, ingredients)
    const savedNutrition: Nutrition = form.originalNutrition
      ? {
          calories: nutritionKnownFields.includes('calories') ? nutrition.calories : form.originalNutrition.calories,
          protein: nutritionKnownFields.includes('protein') ? nutrition.protein : form.originalNutrition.protein,
          carbs: nutritionKnownFields.includes('carbs') ? nutrition.carbs : form.originalNutrition.carbs,
          fat: nutritionKnownFields.includes('fat') ? nutrition.fat : form.originalNutrition.fat,
          fibre: nutritionKnownFields.includes('fibre') ? nutrition.fibre : form.originalNutrition.fibre,
          sugar: nutritionKnownFields.includes('sugar') ? nutrition.sugar : form.originalNutrition.sugar,
          vegServings: nutritionKnownFields.includes('vegServings')
            ? nutrition.vegServings
            : form.originalNutrition.vegServings,
          fruitServings: nutritionKnownFields.includes('fruitServings')
            ? nutrition.fruitServings
            : form.originalNutrition.fruitServings,
        }
      : nutrition
    const payload = {
      date,
      category: form.category,
      name: name.slice(0, 80),
      portion: form.portion.trim().slice(0, 80),
      time: form.time || MEAL_CATEGORY_META[form.category].defaultTime,
      ingredients: ingredients.slice(0, 300),
      cookingMethod: form.cookingMethod || 'Home-cooked',
      source: form.source,
      nutrition: savedNutrition,
      nutritionKnownFields,
      hunger: form.hunger,
      fullness: form.fullness,
      notes: form.notes.trim().slice(0, 400),
      photo: form.photo,
      foodId: form.foodId,
      tags,
    }
    if (meal) {
      updateMeal(meal.id, payload)
      toast.success('Meal updated', { description: `${payload.name} · ${formatMedium(date)}` })
    } else {
      addMeal(payload)
      toast.success('Meal logged', { description: `${payload.name} · ${formatMedium(date)}` })
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="display text-2xl font-medium">{meal ? 'Edit meal' : 'Log a meal'}</DialogTitle>
          <DialogDescription>
            {formatMedium(date)} · Portions and numbers are gentle estimates — close enough is good enough.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {/* Library quick-fill */}
          <div className="flex flex-col gap-2 rounded-2xl bg-beige/55 p-3.5">
            <Label htmlFor="meal-library-search" className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Sparkles className="size-3.5" /> Start from the food library (optional)
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="meal-library-search"
                value={libQuery}
                onChange={(event) => setLibQuery(event.target.value)}
                placeholder="Search idli, ragi dosa, chicken curry, guava…"
                className="bg-card pl-9"
              />
            </div>
            {libraryResults.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {libraryResults.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => {
                      setForm((current) => fromFood(food, current))
                      setLibQuery('')
                    }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-3 py-2 text-left text-sm transition-colors hover:border-sage/50 hover:bg-sage-soft/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{food.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{food.serving}</span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{food.nutrition.calories} kcal</span>
                  </button>
                ))}
              </div>
            )}
            {form.foodId && (
              <p className="text-xs text-muted-foreground">
                Using library values for {foods.find((food) => food.id === form.foodId)?.name ?? 'this food'}. You can
                adjust anything below.
              </p>
            )}
          </div>

          <Segmented
            label="Which part of the day?"
            value={form.category}
            onChange={handleCategoryChange}
            options={MEAL_CATEGORY_ORDER.map((category) => ({ value: category, label: MEAL_CATEGORY_META[category].label }))}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="meal-name">Meal name</Label>
              <Input
                id="meal-name"
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="e.g. Ragi dosa with coconut chutney"
                aria-invalid={Boolean(error && !form.name.trim())}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="meal-portion">Portion</Label>
              <Input
                id="meal-portion"
                value={form.portion}
                onChange={(event) => update('portion', event.target.value)}
                placeholder="e.g. 2 dosas, 1 bowl"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="meal-time">Time</Label>
              <Input id="meal-time" type="time" value={form.time} onChange={(event) => update('time', event.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="meal-ingredients">Ingredients</Label>
              <Textarea
                id="meal-ingredients"
                rows={2}
                value={form.ingredients}
                onChange={(event) => update('ingredients', event.target.value)}
                placeholder="ragi flour, urad dal, coconut chutney"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="meal-method">Cooking method</Label>
              <Select value={form.cookingMethod} onValueChange={(value) => update('cookingMethod', String(value))}>
                <SelectTrigger id="meal-method" className="w-full bg-card">
                  <SelectValue placeholder="Choose a method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {COOKING_METHODS.map((method) => (
                      <SelectItem key={method} value={method}>
                        {method}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <Segmented
              label="Where was it from?"
              value={form.source}
              onChange={(value) => update('source', value)}
              options={[
                { value: 'homemade', label: 'Homemade' },
                { value: 'outside', label: 'Outside' },
              ]}
            />
          </div>

          {/* Nutrition */}
          <section className="flex flex-col gap-3 rounded-2xl border border-border/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium">Nutrition estimate</h3>
              <span className="text-xs text-muted-foreground">Fill what you know</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(
                [
                  { key: 'calories', label: 'Calories', unit: 'kcal' },
                  { key: 'protein', label: 'Protein', unit: 'g' },
                  { key: 'carbs', label: 'Carbohydrates', unit: 'g' },
                  { key: 'fat', label: 'Fat', unit: 'g' },
                  { key: 'fibre', label: 'Fibre', unit: 'g' },
                  { key: 'sugar', label: 'Added sugar', unit: 'g' },
                  { key: 'vegServings', label: 'Vegetables', unit: 'servings' },
                  { key: 'fruitServings', label: 'Fruit', unit: 'servings' },
                ] as const
              ).map((field) => (
                <div key={field.key} className="flex flex-col gap-1.5">
                  <Label htmlFor={`meal-${field.key}`} className="text-xs text-muted-foreground">
                    {field.label} <span className="font-normal">({field.unit})</span>
                  </Label>
                  <Input
                    id={`meal-${field.key}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={form[field.key]}
                    onChange={(event) => update(field.key, event.target.value)}
                    placeholder="0"
                  />
                </div>
              ))}
            </div>

            {(form.tags.length > 0 || form.name.trim().length > 0) && (
              <div className="flex flex-col gap-2 rounded-2xl bg-sage-soft/50 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-sage-deep">
                    Meal rating {rating.hasNutritionData ? <><span className="display text-lg">{rating.score.toFixed(1)}</span>/10</> : '—'} · {rating.word}
                  </p>
                </div>
                <p className="text-sm leading-relaxed text-foreground/80">{rating.summary}</p>
                {form.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {form.tags.map((tag) => (
                      <Chip key={tag} tone="sage">
                        {tag.replace(/-/g, ' ')}
                      </Chip>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Hunger & fullness */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Hunger before eating</span>
              <div className="flex gap-1.5" role="group" aria-label="Hunger before eating">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={form.hunger === value}
                    aria-label={`${value} of 5 — ${HUNGER_WORDS[value - 1]}`}
                    onClick={() => update('hunger', value)}
                    className={cn(
                      'h-9 flex-1 rounded-full text-sm font-medium transition-colors',
                      form.hunger === value ? 'bg-sage text-white' : 'bg-muted text-muted-foreground hover:bg-beige',
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
              <span className="text-xs text-muted-foreground">{HUNGER_WORDS[form.hunger - 1]}</span>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Fullness after eating</span>
              <div className="flex gap-1.5" role="group" aria-label="Fullness after eating">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={form.fullness === value}
                    aria-label={`${value} of 5 — ${FULLNESS_WORDS[value - 1]}`}
                    onClick={() => update('fullness', value)}
                    className={cn(
                      'h-9 flex-1 rounded-full text-sm font-medium transition-colors',
                      form.fullness === value ? 'bg-plum text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-beige',
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
              <span className="text-xs text-muted-foreground">{FULLNESS_WORDS[form.fullness - 1]}</span>
            </div>
          </div>

          {/* Notes & photo */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="meal-notes">Personal notes</Label>
              <Textarea
                id="meal-notes"
                rows={2}
                value={form.notes}
                onChange={(event) => update('notes', event.target.value)}
                placeholder="How did this meal feel? Any bloating, energy dips?"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Food photo (optional)</span>
              {form.photo ? (
                <div className="relative overflow-hidden rounded-2xl border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={form.photo} alt="Photo of this meal" className="h-28 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => update('photo', undefined)}
                    aria-label="Remove photo"
                    className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-card/90 text-foreground shadow"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ) : (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => {
                      void handlePhoto(event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                  <Button type="button" variant="outline" className="justify-start bg-card" onClick={() => fileRef.current?.click()}>
                    <Camera data-icon="inline-start" />
                    Add a photo
                  </Button>
                  <span className="text-xs text-muted-foreground">Saved privately to your account. Keep it under 900KB.</span>
                </>
              )}
            </div>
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
          <Button type="button" onClick={handleSave}>
            {meal ? 'Save changes' : 'Add to diary'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function dateLabelForDialog(date: DateKey): string {
  const today = todayKey()
  if (date === today) return 'Today'
  if (date === addDaysKey(today, -1)) return 'Yesterday'
  return formatMedium(date)
}
