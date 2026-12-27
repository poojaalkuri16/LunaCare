'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  FOOD_CATEGORIES,
  knownNutritionFieldsForFood,
  type FoodCategory,
  type FoodItem,
} from '@/lib/foods'
import { MEAL_CATEGORY_ORDER } from '@/lib/nutrition'
import { useLuna } from '@/lib/store'
import { NUTRITION_FIELDS, type Nutrition, type NutritionField } from '@/lib/types'
import { cn } from '@/lib/utils'

const NUTRITION_LABELS: Record<NutritionField, string> = {
  calories: 'Calories',
  protein: 'Protein (g)',
  carbs: 'Carbohydrates (g)',
  fat: 'Fat (g)',
  fibre: 'Fibre (g)',
  sugar: 'Added sugar (g)',
  vegServings: 'Vegetable servings',
  fruitServings: 'Fruit servings',
}

const NUTRITION_LIMITS: Record<NutritionField, number> = {
  calories: 20_000,
  protein: 1000,
  carbs: 2000,
  fat: 1000,
  fibre: 500,
  sugar: 1000,
  vegServings: 50,
  fruitServings: 50,
}

const EMPTY_NUTRITION_VALUES: Record<NutritionField, string> = {
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  fibre: '',
  sugar: '',
  vegServings: '',
  fruitServings: '',
}

export function CustomFoodDialog({
  open,
  onOpenChange,
  food,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  food?: FoodItem | null
}) {
  const { addCustomFood, updateCustomFood } = useLuna()
  const [name, setName] = useState('')
  const [serving, setServing] = useState('')
  const [prepMinutes, setPrepMinutes] = useState('')
  const [description, setDescription] = useState('')
  const [ingredients, setIngredients] = useState('')
  const [nutritionValues, setNutritionValues] = useState(EMPTY_NUTRITION_VALUES)
  const [categories, setCategories] = useState<FoodCategory[]>([])
  const [tags, setTags] = useState('')
  const [diet, setDiet] = useState<'veg' | 'nonveg' | 'vegan'>('veg')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    if (food) {
      const knownFields = new Set(knownNutritionFieldsForFood(food))
      setName(food.name)
      setServing(food.serving)
      setPrepMinutes(food.prepMinutes === undefined ? '' : String(food.prepMinutes))
      setDescription(food.description)
      setIngredients(food.ingredients.join(', '))
      setNutritionValues({
        calories: knownFields.has('calories') ? String(food.nutrition.calories) : '',
        protein: knownFields.has('protein') ? String(food.nutrition.protein) : '',
        carbs: knownFields.has('carbs') ? String(food.nutrition.carbs) : '',
        fat: knownFields.has('fat') ? String(food.nutrition.fat) : '',
        fibre: knownFields.has('fibre') ? String(food.nutrition.fibre) : '',
        sugar: knownFields.has('sugar') ? String(food.nutrition.sugar) : '',
        vegServings: knownFields.has('vegServings') ? String(food.nutrition.vegServings) : '',
        fruitServings: knownFields.has('fruitServings') ? String(food.nutrition.fruitServings) : '',
      })
      setCategories([...food.categories])
      setTags(food.tags.join(', '))
      setDiet(food.diet)
      setError(null)
      return
    }
    setName('')
    setServing('')
    setPrepMinutes('')
    setDescription('')
    setIngredients('')
    setNutritionValues(EMPTY_NUTRITION_VALUES)
    setCategories([])
    setTags('')
    setDiet('veg')
    setError(null)
  }, [open, food])

  const toggleCategory = (category: FoodCategory) => {
    setCategories((current) =>
      current.includes(category) ? current.filter((item) => item !== category) : [...current, category],
    )
  }

  const handleSave = () => {
    if (!name.trim()) {
      setError('Please give this food or meal a name.')
      return
    }
    if (!serving.trim()) {
      setError('Please add a portion or serving size.')
      return
    }
    const rawPrepMinutes = prepMinutes.trim()
    let parsedPrepMinutes: number | undefined
    if (rawPrepMinutes) {
      const parsed = Number(rawPrepMinutes)
      if (!/^\d+$/.test(rawPrepMinutes) || !Number.isSafeInteger(parsed)) {
        setError('Preparation time must be a non-negative whole number.')
        return
      }
      parsedPrepMinutes = parsed
    }

    const knownFields: NutritionField[] = []
    const parseField = (field: NutritionField): number => {
      const raw = nutritionValues[field].trim()
      if (!raw) return 0
      const value = Number(raw)
      if (!Number.isFinite(value) || value < 0 || value > NUTRITION_LIMITS[field]) return Number.NaN
      knownFields.push(field)
      return Math.round(value * 100) / 100
    }
    const nutrition: Nutrition = {
      calories: parseField('calories'),
      protein: parseField('protein'),
      carbs: parseField('carbs'),
      fat: parseField('fat'),
      fibre: parseField('fibre'),
      sugar: parseField('sugar'),
      vegServings: parseField('vegServings'),
      fruitServings: parseField('fruitServings'),
    }
    if (NUTRITION_FIELDS.some((field) => !Number.isFinite(nutrition[field]))) {
      setError('Please check the nutrition values. They must be valid non-negative numbers.')
      return
    }

    const input = {
      name: name.trim().slice(0, 80),
      serving: serving.trim().slice(0, 120),
      description: description.trim().slice(0, 1000),
      ingredients: ingredients.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 100),
      categories,
      mealSlots: [...MEAL_CATEGORY_ORDER],
      prepMinutes: parsedPrepMinutes,
      prepMinutesKnown: parsedPrepMinutes === undefined ? undefined : true,
      nutrition,
      nutritionKnownFields: knownFields,
      tags: Array.from(new Set(tags.split(',').map((tag) => tag.trim()).filter(Boolean))).slice(0, 20),
      diet,
    }
    if (food) {
      if (!updateCustomFood(food.id, input)) {
        setError('This custom food is no longer available to edit.')
        return
      }
      toast.success('Food library entry updated', { description: name.trim() })
    } else {
      addCustomFood(input)
      toast.success('Added to your food library', { description: name.trim() })
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="display text-2xl font-medium">
            {food ? 'Edit food library entry' : 'Add to your food library'}
          </DialogTitle>
          <DialogDescription>
            {food
              ? 'Update this reusable food or meal. Blank nutrition values stay unknown.'
              : 'Save a reusable food or meal with any nutrition details you know. Blank values stay unknown.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="custom-food-name">Food or meal name</Label>
              <Input
                id="custom-food-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(error && !name.trim())}
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="custom-food-serving">Portion or serving size</Label>
              <Input
                id="custom-food-serving"
                value={serving}
                onChange={(event) => setServing(event.target.value)}
                placeholder="e.g. 1 bowl, 2 pieces"
                aria-invalid={Boolean(error && !serving.trim())}
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="custom-food-prep-minutes">Preparation / Cooking time (minutes, optional)</Label>
              <Input
                id="custom-food-prep-minutes"
                type="number"
                min="0"
                step="1"
                value={prepMinutes}
                onChange={(event) => setPrepMinutes(event.target.value)}
                placeholder="e.g. 20"
                aria-invalid={Boolean(error && prepMinutes.trim() && !/^\d+$/.test(prepMinutes.trim()))}
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="custom-food-description">Description (optional)</Label>
              <Textarea
                id="custom-food-description"
                rows={2}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="custom-food-ingredients">Ingredients (optional, comma-separated)</Label>
              <Textarea
                id="custom-food-ingredients"
                rows={2}
                value={ingredients}
                onChange={(event) => setIngredients(event.target.value)}
                placeholder="e.g. paneer, tomato, onion"
              />
            </div>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">Nutrition per serving (optional)</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {NUTRITION_FIELDS.map((field) => (
                <div key={field} className="flex flex-col gap-1.5">
                  <Label htmlFor={`custom-food-${field}`} className="text-xs">
                    {NUTRITION_LABELS[field]}
                  </Label>
                  <Input
                    id={`custom-food-${field}`}
                    type="number"
                    min="0"
                    max={NUTRITION_LIMITS[field]}
                    step="any"
                    value={nutritionValues[field]}
                    onChange={(event) =>
                      setNutritionValues((current) => ({ ...current, [field]: event.target.value }))
                    }
                  />
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Categories (optional)</legend>
            <div className="flex flex-wrap gap-1.5">
              {FOOD_CATEGORIES.map((category) => (
                <button
                  key={category.key}
                  type="button"
                  aria-pressed={categories.includes(category.key)}
                  onClick={() => toggleCategory(category.key)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    categories.includes(category.key)
                      ? 'border-plum bg-plum text-primary-foreground'
                      : 'border-border bg-card text-foreground/70 hover:bg-muted',
                  )}
                >
                  {category.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="custom-food-tags">Tags (optional, comma-separated)</Label>
              <Input
                id="custom-food-tags"
                value={tags}
                onChange={(event) => setTags(event.target.value)}
                placeholder="e.g. protein-rich, homemade"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="custom-food-diet">Diet</Label>
              <Select value={diet} onValueChange={(value) => {
                if (value === 'veg' || value === 'vegan' || value === 'nonveg') setDiet(value)
              }}>
                <SelectTrigger id="custom-food-diet" className="w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="veg">Vegetarian</SelectItem>
                  <SelectItem value="vegan">Plant-based</SelectItem>
                  <SelectItem value="nonveg">Non-vegetarian</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="rounded-full" onClick={handleSave}>
            {food ? 'Save changes' : 'Save to library'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
