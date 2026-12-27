'use client'

import { Clock, Heart, Pencil, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Chip, EmptyState } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  FOOD_CATEGORIES,
  FOOD_LIBRARY,
  knownNutritionFieldsForFood,
  preparationTimeLabel,
  searchFoods,
  type FoodCategory,
  type FoodItem,
} from '@/lib/foods'
import { useLuna } from '@/lib/store'
import type { NutritionField } from '@/lib/types'
import { cn } from '@/lib/utils'

export function FoodLibrary({
  onAdd,
  onEdit,
}: {
  onAdd: (food: FoodItem) => void
  onEdit: (food: FoodItem) => void
}) {
  const { data, toggleFavoriteFood } = useLuna()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<FoodCategory | 'all'>('all')
  const [favouritesOnly, setFavouritesOnly] = useState(false)
  const foods = useMemo(() => [...FOOD_LIBRARY, ...data.customFoods], [data.customFoods])

  const results = useMemo(() => {
    let items = searchFoods(query, foods)
    if (category !== 'all') items = items.filter((food) => food.categories.includes(category))
    if (favouritesOnly) items = items.filter((food) => data.favoriteFoods.includes(food.id))
    return items
  }, [query, category, favouritesOnly, data.favoriteFoods, foods])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search foods, ingredients or dishes — dal, ragi, paneer, guava…"
              aria-label="Search the food library"
              className="h-10 bg-card pl-9"
            />
          </div>
          <button
            type="button"
            aria-pressed={favouritesOnly}
            onClick={() => setFavouritesOnly((value) => !value)}
            className={cn(
              'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors',
              favouritesOnly
                ? 'border-terracotta bg-terracotta text-white'
                : 'border-border bg-card text-foreground/75 hover:bg-muted',
            )}
          >
            <Heart className={cn('size-4', favouritesOnly && 'fill-current')} />
            Favourites
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Food categories">
          <button
            type="button"
            aria-pressed={category === 'all'}
            onClick={() => setCategory('all')}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
              category === 'all' ? 'border-plum bg-plum text-primary-foreground' : 'border-border bg-card text-foreground/70 hover:bg-muted',
            )}
          >
            All foods
          </button>
          {FOOD_CATEGORIES.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={category === item.key}
              onClick={() => setCategory(item.key)}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                category === item.key ? 'border-plum bg-plum text-primary-foreground' : 'border-border bg-card text-foreground/70 hover:bg-muted',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        {category !== 'all' && (
          <p className="text-xs text-muted-foreground">
            {FOOD_CATEGORIES.find((item) => item.key === category)?.blurb}
          </p>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        {results.length} food{results.length === 1 ? '' : 's'}
        {favouritesOnly ? ' in your favourites' : ''} — Indian-first, with non-vegetarian options. Values are gentle
        estimates per serving.
      </p>

      {results.length === 0 ? (
        <EmptyState
          icon={Search}
          title={favouritesOnly ? 'No favourites here yet' : 'No foods matched that search'}
          description={
            favouritesOnly
              ? 'Tap the heart on any food that you enjoy — it will be saved here for quick ideas.'
              : 'Try a shorter word, like “dal”, “dosa”, “curd” or “guava”.'
          }
        >
          {(query || category !== 'all' || favouritesOnly) && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => {
                setQuery('')
                setCategory('all')
                setFavouritesOnly(false)
              }}
            >
              Clear filters
            </Button>
          )}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {results.map((food) => {
            const favourite = data.favoriteFoods.includes(food.id)
            const knownFields = knownNutritionFieldsForFood(food)
            const prepTime = preparationTimeLabel(food.prepMinutes)
            const isCustomFood = data.customFoods.some((customFood) => customFood.id === food.id)
            return (
              <li key={food.id} className="flex flex-col rounded-[1.6rem] border border-border/75 bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[0.95rem] font-medium leading-snug">{food.name}</h3>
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
                  {prepTime && (
                    <Chip tone="neutral">
                      <Clock className="size-3" /> {prepTime}
                    </Chip>
                  )}
                  {food.tags.slice(0, 3).map((tag) => (
                    <Chip key={tag} tone={tag === 'high-sugar' ? 'terracotta' : 'sage'}>
                      {tag.replace(/-/g, ' ')}
                    </Chip>
                  ))}
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-beige/60 p-3 text-center">
                  {[
                    { field: 'calories', label: 'kcal', value: food.nutrition.calories },
                    { field: 'protein', label: 'protein', value: `${food.nutrition.protein}g` },
                    { field: 'fibre', label: 'fibre', value: `${food.nutrition.fibre}g` },
                    { field: 'carbs', label: 'carbs', value: `${food.nutrition.carbs}g` },
                    { field: 'fat', label: 'fat', value: `${food.nutrition.fat}g` },
                    { field: 'sugar', label: 'sugar', value: `${food.nutrition.sugar}g` },
                  ].map((item) => (
                    <div key={item.label}>
                      <dt className="text-[0.65rem] uppercase tracking-[0.1em] text-muted-foreground">{item.label}</dt>
                      <dd className="text-sm font-medium tabular-nums">
                        {knownFields.includes(item.field as NutritionField) ? item.value : '—'}
                      </dd>
                    </div>
                  ))}
                </dl>

                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground/70">Ingredients: </span>
                  {food.ingredients.join(', ')}
                </p>

                <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                  <span className="text-[0.7rem] text-muted-foreground">
                    {food.diet === 'nonveg' ? 'Non-vegetarian' : food.diet === 'vegan' ? 'Plant-based' : 'Vegetarian'} · estimate
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    {isCustomFood && (
                      <Button variant="outline" size="sm" className="rounded-full" onClick={() => onEdit(food)}>
                        <Pencil data-icon="inline-start" />
                        Edit
                      </Button>
                    )}
                    <Button size="sm" className="rounded-full" onClick={() => onAdd(food)}>
                      <Plus data-icon="inline-start" />
                      Add to diary
                    </Button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <p className="rounded-2xl bg-beige/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        A gentle reminder: no single food cures PCOS, and no food is forbidden. This library is here to make balanced,
        satisfying meals a little easier to reach for.
      </p>
    </div>
  )
}
