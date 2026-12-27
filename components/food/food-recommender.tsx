'use client'

import { Clock, Heart, Plus, RefreshCw, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Chip, SoftNote } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { preparationTimeLabel, type FoodItem } from '@/lib/foods'
import { MEAL_CATEGORY_META, MEAL_CATEGORY_ORDER } from '@/lib/nutrition'
import { categoryForTime, gapsSummary, recommendFoods } from '@/lib/recommend'
import { useLuna } from '@/lib/store'
import { todayKey } from '@/lib/date'
import type { MealCategory } from '@/lib/types'
import { cn } from '@/lib/utils'

export function FoodRecommender({ onAdd }: { onAdd: (food: FoodItem, category?: MealCategory) => void }) {
  const { data, toggleFavoriteFood } = useLuna()
  const today = todayKey()
  const [slot, setSlot] = useState<MealCategory>(() => categoryForTime())
  const [ingredients, setIngredients] = useState('')
  const [rotation, setRotation] = useState(0)

  const pool = useMemo(
    () => recommendFoods(data, today, slot, ingredients, 6),
    [data, today, slot, ingredients],
  )
  const offset = pool.length ? rotation % pool.length : 0
  const recommendations = [...pool.slice(offset), ...pool.slice(0, offset)].slice(0, 3)
  const gaps = useMemo(() => gapsSummary(data, today), [data, today])
  const hasIngredientInput = ingredients.split(',').some((ingredient) => ingredient.trim().length > 0)

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-[1.75rem] bg-gradient-to-br from-plum to-plum-soft p-6 text-primary-foreground sm:p-8">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/10 px-3 py-1 text-xs font-medium text-blush">
          <Sparkles className="size-3.5" /> What should I eat today?
        </span>
        <h2 className="display mt-3 text-3xl leading-tight sm:text-4xl">Ideas shaped by your day.</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-primary-foreground/75">
          Suggestions consider today&apos;s nutritional gaps, your preferences, what you have already logged, ingredients
          you have at home and how your body feels today.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.25fr]">
        <div className="flex flex-col gap-4 rounded-[1.6rem] border border-border/75 bg-card p-5">
          <div>
            <p className="text-sm font-medium">Which meal are you planning?</p>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Meal">
              {MEAL_CATEGORY_ORDER.map((category) => (
                <button
                  key={category}
                  type="button"
                  aria-pressed={slot === category}
                  onClick={() => {
                    setSlot(category)
                    setRotation(0)
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    slot === category ? 'border-plum bg-plum text-primary-foreground' : 'border-border bg-card text-foreground/70 hover:bg-muted',
                  )}
                >
                  {MEAL_CATEGORY_META[category].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="recommend-ingredients" className="text-sm font-medium">
              Ingredients you have (optional)
            </label>
            <Input
              id="recommend-ingredients"
              value={ingredients}
              onChange={(event) => {
                setIngredients(event.target.value)
                setRotation(0)
              }}
              placeholder="e.g. paneer, tomato, curd, ragi"
              className="bg-card"
            />
            <span className="text-xs text-muted-foreground">Separate with commas. We&apos;ll match dishes that use them.</span>
          </div>

          <div>
            <p className="text-sm font-medium">Today&apos;s gentle gaps</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {gaps.map((gap) => (
                <Chip key={gap.key} tone={gap.met ? 'sage' : 'terracotta'}>
                  {gap.label}
                </Chip>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {gaps.every((gap) => gap.met)
                ? 'Today is already nicely balanced — these ideas keep it going.'
                : 'Unmet areas are not failures. They simply shape what might feel good next.'}
            </p>
          </div>

          <SoftNote tone="lavender" icon={Sparkles}>
            Recommendations are friendly nudges, not medical nutrition therapy. No single food treats or cures PCOS.
          </SoftNote>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="display text-2xl">
              {MEAL_CATEGORY_META[slot].label} ideas
            </h3>
            <Button variant="outline" size="sm" className="rounded-full bg-card" onClick={() => setRotation((value) => value + 1)}>
              <RefreshCw data-icon="inline-start" />
              Refresh ideas
            </Button>
          </div>

          {recommendations.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              {hasIngredientInput
                ? 'No dishes in this meal category match those ingredients yet. Try another ingredient or meal.'
                : 'No suggestions yet for this combination. Try a different meal or clear the ingredients.'}
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {recommendations.map(({ food, reason }) => {
                const favourite = data.favoriteFoods.includes(food.id)
                const prepTime = preparationTimeLabel(food.prepMinutes)
                return (
                  <li key={food.id} className="rounded-[1.5rem] border border-border/75 bg-card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="text-base font-medium leading-snug">{food.name}</h4>
                        <p className="mt-0.5 text-xs text-muted-foreground">{food.serving}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={favourite ? `Remove ${food.name} from favourites` : `Save ${food.name} to favourites`}
                        aria-pressed={favourite}
                        onClick={() => toggleFavoriteFood(food.id)}
                        className={cn(
                          'grid size-8 shrink-0 place-items-center rounded-full border transition-colors',
                          favourite ? 'border-terracotta bg-terracotta text-white' : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        <Heart className={cn('size-4', favourite && 'fill-current')} />
                      </button>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{food.description}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <Chip tone="sage">{food.nutrition.protein}g protein</Chip>
                      <Chip tone="sage">{food.nutrition.fibre}g fibre</Chip>
                      <Chip tone="neutral">{food.nutrition.calories} kcal</Chip>
                      {prepTime && (
                        <Chip tone="neutral">
                          <Clock className="size-3" /> {prepTime}
                        </Chip>
                      )}
                    </div>
                    <div className="mt-3 rounded-2xl bg-sage-soft/50 px-3.5 py-2.5 text-xs leading-relaxed text-sage-deep">
                      {reason}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">Ingredients: {food.ingredients.slice(0, 4).join(', ')}</span>
                      <Button size="sm" className="rounded-full" onClick={() => onAdd(food, slot)}>
                        <Plus data-icon="inline-start" />
                        Add to diary
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
