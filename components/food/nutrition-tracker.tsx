'use client'

import { Pencil, Plus, Trash2, UtensilsCrossed } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Chip, DateStepper, EmptyState, PageHeader, ScoreRing } from '@/components/common'
import { FoodLibrary } from '@/components/food/food-library'
import { FoodRecommender } from '@/components/food/food-recommender'
import { CustomFoodDialog } from '@/components/food/custom-food-dialog'
import { MealDialog } from '@/components/food/meal-dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatMedium, todayKey } from '@/lib/date'
import { foodToMealPreset, type FoodItem } from '@/lib/foods'
import {
  getDailyFoodScore,
  mealCategoryTotals,
  MEAL_CATEGORY_META,
  MEAL_CATEGORY_ORDER,
  mealsForDate,
  rateMeal,
  ratingTone,
} from '@/lib/nutrition'
import { categoryForTime } from '@/lib/recommend'
import { useLuna } from '@/lib/store'
import type { DateKey, Meal, MealCategory } from '@/lib/types'
import { cn } from '@/lib/utils'

type TabKey = 'diary' | 'library' | 'ideas'

function ratingChipClass(score: number): string {
  const tone = ratingTone(score)
  if (tone === 'good') return 'bg-sage-soft text-sage-deep'
  if (tone === 'ok') return 'bg-beige text-foreground/75'
  return 'bg-terracotta-soft text-terracotta-deep'
}

export function NutritionTracker() {
  const { data, deleteMeal } = useLuna()
  const today = todayKey()
  const [tab, setTab] = useState<TabKey>('diary')
  const [selectedDate, setSelectedDate] = useState<DateKey>(today)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [customFoodDialogOpen, setCustomFoodDialogOpen] = useState(false)
  const [dialogDate, setDialogDate] = useState<DateKey>(today)
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null)
  const [editingCustomFood, setEditingCustomFood] = useState<FoodItem | null>(null)
  const [preset, setPreset] = useState<Partial<Meal> | null>(null)
  const [defaultCategory, setDefaultCategory] = useState<MealCategory | undefined>(undefined)
  const [mealToDelete, setMealToDelete] = useState<Meal | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('add') === '1') {
      setDialogDate(todayKey())
      setEditingMeal(null)
      setPreset(null)
      setDefaultCategory(categoryForTime())
      setDialogOpen(true)
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  const meals = mealsForDate(data, selectedDate)
  const grouped = mealCategoryTotals(meals)
  const score = getDailyFoodScore(data, selectedDate)
  const isToday = selectedDate === today

  const openAdd = (category?: MealCategory) => {
    setDialogDate(selectedDate)
    setEditingMeal(null)
    setPreset(null)
    setDefaultCategory(category ?? categoryForTime())
    setDialogOpen(true)
  }

  const openEdit = (meal: Meal) => {
    setDialogDate(meal.date)
    setEditingMeal(meal)
    setPreset(null)
    setDialogOpen(true)
  }

  const openFromFood = (food: FoodItem, category?: MealCategory) => {
    const timeSlot = categoryForTime()
    const chosenSlot = category ?? (food.mealSlots.includes(timeSlot) ? timeSlot : food.mealSlots[0])
    setDialogDate(todayKey())
    setEditingMeal(null)
    setDefaultCategory(chosenSlot)
    setPreset({ ...foodToMealPreset(food), category: chosenSlot })
    setDialogOpen(true)
  }

  const openAddCustomFood = () => {
    setEditingCustomFood(null)
    setCustomFoodDialogOpen(true)
  }

  const openEditCustomFood = (food: FoodItem) => {
    setEditingCustomFood(food)
    setCustomFoodDialogOpen(true)
  }

  const handleCustomFoodDialogChange = (open: boolean) => {
    setCustomFoodDialogOpen(open)
    if (!open) setEditingCustomFood(null)
  }

  const confirmDelete = () => {
    if (!mealToDelete) return
    deleteMeal(mealToDelete.id)
    toast.success('Meal removed', { description: mealToDelete.name })
    setMealToDelete(null)
  }

  const scoreTone = score.score >= 70 ? 'sage' : score.score >= 50 ? 'terracotta' : 'lavender'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Food & Nutrition"
        title="Nourish, gently."
        description="An Indian-food-friendly meal diary with honest ratings, a searchable food library and ideas shaped by your day. No food is forbidden here."
      >
        {tab === 'library' ? (
          <Button className="rounded-full" onClick={openAddCustomFood}>
            <Plus data-icon="inline-start" />
            Add to Library
          </Button>
        ) : (
          <Button className="rounded-full" onClick={() => openAdd()}>
            <Plus data-icon="inline-start" />
            Log a meal
          </Button>
        )}
      </PageHeader>

      <Tabs value={tab} onValueChange={(value) => setTab(value as TabKey)} className="gap-6">
        <TabsList className="group-data-horizontal/tabs:h-auto h-auto w-full flex-wrap justify-start gap-1 rounded-2xl bg-muted p-1.5 sm:w-fit">
          <TabsTrigger value="diary" className="h-9 flex-none rounded-xl px-3 text-sm sm:min-w-28 sm:px-4">
            Meal diary
          </TabsTrigger>
          <TabsTrigger value="library" className="h-9 flex-none rounded-xl px-3 text-sm sm:min-w-28 sm:px-4">
            Food library
          </TabsTrigger>
          <TabsTrigger value="ideas" className="h-9 flex-none rounded-xl px-3 text-sm sm:min-w-28 sm:px-4">
            What should I eat?
          </TabsTrigger>
        </TabsList>

        <TabsContent value="diary" className="flex flex-col gap-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <DateStepper date={selectedDate} onChange={setSelectedDate} max={today} label="Diary day" />
            <Button variant="outline" className="w-fit rounded-full bg-card" onClick={() => openAdd()}>
              <Plus data-icon="inline-start" />
              Add meal {isToday ? 'to today' : `to ${formatMedium(selectedDate)}`}
            </Button>
          </div>

          {/* Daily food score */}
          <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
            <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,290px)_1fr]">
              <div className="flex items-center gap-4">
                <ScoreRing
                  value={score.hasData ? score.score : 0}
                  size={116}
                  stroke={10}
                  tone={scoreTone}
                  ariaLabel={`Daily food score ${score.hasData ? score.score : 'not yet available'} out of 100`}
                >
                  <span className="display text-3xl leading-none">{score.hasData ? score.score : '—'}</span>
                  <span className="mt-1 text-[0.58rem] uppercase tracking-[0.15em] text-muted-foreground">of 100</span>
                </ScoreRing>
                <div className="min-w-0">
                  <p className="eyebrow">Daily food score</p>
                  <p className="display mt-1 text-2xl leading-tight">{score.word}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {score.hasData
                      ? `${score.mealsCount} meal${score.mealsCount === 1 ? '' : 's'} · ${score.avgMealRating === null ? 'nutrition details needed' : `avg rating ${score.avgMealRating}/10`}`
                      : 'Log a meal to begin.'}
                  </p>
                  {score.provisional && (
                    <div className="mt-2">
                      <Chip tone="terracotta">Provisional score</Chip>
                      <p className="mt-1 text-xs text-muted-foreground">Still missing: {score.missing.join(', ')}. This is an incomplete snapshot, not a judgement.</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {score.parts.map((part) => (
                  <div key={part.key}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium">{part.label}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {Math.round(part.score)} / {part.max}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-sage transition-[width] duration-700"
                        style={{ width: `${Math.max(0, Math.min(100, (part.score / part.max) * 100))}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[0.7rem] leading-relaxed text-muted-foreground">{part.detail}</p>
                  </div>
                ))}
              </div>
            </CardContent>
            <CardFooter className="justify-between gap-3 text-xs leading-relaxed text-muted-foreground">
              <span>
                <span className="font-medium text-foreground/75">How it works:</span> Meal balance 30 · Protein 20 ·
                Fibre &amp; vegetables 20 · Hydration 10 · Fruit 10 · Added-sugar awareness 10. A gentle reflection, not a
                grade.
              </span>
            </CardFooter>
          </Card>

          {/* Meal slots */}
          {meals.length === 0 && (
            <EmptyState
              icon={UtensilsCrossed}
              title="Your diary is a fresh page"
              description={
                isToday
                  ? 'Log what you eat and drink today — even one meal is enough to see a gentle food score.'
                  : 'Nothing was logged for this day. You can still add a meal to it.'
              }
            >
              <Button size="sm" className="rounded-full" onClick={() => openAdd()}>
                <Plus data-icon="inline-start" />
                Log a meal
              </Button>
            </EmptyState>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {MEAL_CATEGORY_ORDER.map((category) => {
              const slotMeals = grouped[category]
              const meta = MEAL_CATEGORY_META[category]
              return (
                <section key={category} className="rounded-[1.6rem] border border-border/70 bg-card p-4 sm:p-5" aria-label={meta.label}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-medium">{meta.label}</h3>
                      <p className="text-xs text-muted-foreground">{meta.hint}</p>
                    </div>
                    <Button variant="ghost" size="sm" className="rounded-full" onClick={() => openAdd(category)}>
                      <Plus data-icon="inline-start" />
                      Add
                    </Button>
                  </div>

                  {slotMeals.length === 0 ? (
                    <p className="mt-3 rounded-2xl border border-dashed border-border px-3.5 py-3 text-xs text-muted-foreground">
                      Nothing logged for {meta.label.toLowerCase()} yet.
                    </p>
                  ) : (
                    <ul className="mt-3 flex flex-col gap-3">
                      {slotMeals.map((meal) => {
                        const rating = rateMeal(meal)
                        return (
                          <li key={meal.id} className="rounded-2xl bg-beige/55 p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 gap-3">
                                {meal.photo && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={meal.photo} alt={`Photo of ${meal.name}`} className="size-14 shrink-0 rounded-xl object-cover" />
                                )}
                                <div className="min-w-0">
                                  <p className="text-sm font-medium leading-snug">{meal.name}</p>
                                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                                    {[meal.time, meal.portion, meal.source === 'outside' ? 'Outside food' : 'Homemade', meal.cookingMethod]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${meal.name}`} onClick={() => openEdit(meal)}>
                                  <Pencil />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Delete ${meal.name}`}
                                  onClick={() => setMealToDelete(meal)}
                                >
                                  <Trash2 />
                                </Button>
                              </div>
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[0.7rem]">
                              <span className={cn('rounded-full px-2 py-0.5 font-medium tabular-nums', rating.hasNutritionData ? ratingChipClass(rating.score) : 'bg-muted text-muted-foreground')}>
                                {rating.hasNutritionData ? `${rating.score.toFixed(1)}/10` : 'Not rated'}
                              </span>
                              <span className="rounded-full bg-card px-2 py-0.5 text-muted-foreground">{meal.nutrition.calories} kcal</span>
                              <span className="rounded-full bg-card px-2 py-0.5 text-muted-foreground">{meal.nutrition.protein}g protein</span>
                              <span className="rounded-full bg-card px-2 py-0.5 text-muted-foreground">{meal.nutrition.fibre}g fibre</span>
                              {meal.nutrition.sugar > 0 && (
                                <span className="rounded-full bg-card px-2 py-0.5 text-muted-foreground">{meal.nutrition.sugar}g added sugar</span>
                              )}
                              <span className="rounded-full bg-card px-2 py-0.5 text-muted-foreground">
                                Hunger {meal.hunger}/5 · Fullness {meal.fullness}/5
                              </span>
                            </div>

                            <p className="mt-2 text-xs leading-relaxed text-foreground/70">
                              {rating.hasNutritionData && <span className="font-medium">{rating.score.toFixed(1)}/10 — </span>}
                              {rating.summary}
                            </p>
                            {meal.notes && <p className="mt-1.5 text-xs italic text-muted-foreground">&ldquo;{meal.notes}&rdquo;</p>}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              )
            })}
          </div>
        </TabsContent>

        <TabsContent value="library">
          <FoodLibrary onAdd={openFromFood} onEdit={openEditCustomFood} />
        </TabsContent>

        <TabsContent value="ideas">
          <FoodRecommender onAdd={openFromFood} />
        </TabsContent>
      </Tabs>

      <MealDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        date={dialogDate}
        meal={editingMeal}
        preset={preset}
        defaultCategory={defaultCategory}
      />

      <CustomFoodDialog
        open={customFoodDialogOpen}
        onOpenChange={handleCustomFoodDialogChange}
        food={editingCustomFood}
      />

      <AlertDialog open={Boolean(mealToDelete)} onOpenChange={(open) => !open && setMealToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this meal?</AlertDialogTitle>
            <AlertDialogDescription>
              {mealToDelete
                ? `“${mealToDelete.name}” from ${formatMedium(mealToDelete.date)} will be removed from your diary. This can't be undone.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Remove meal
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
