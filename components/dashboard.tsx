'use client'

import {
  Activity,
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardCheck,
  Droplets,
  Flower2,
  Footprints,
  Heart,
  Info,
  Leaf,
  Moon,
  Sprout,
  UtensilsCrossed,
  Wind,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { TrendChart } from '@/components/charts'
import { CheckInDialog } from '@/components/check-in-dialog'
import { Chip, EmptyState, LinkButton, Meter, ScoreRing, SoftNote } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  addDaysKey,
  formatDateLong,
  formatHoursMinutes,
  formatShort,
  greetingForHour,
  lastNDays,
  relativeDayLabel,
  sleepDurationMinutes,
  todayKey,
  weekdayNarrow,
} from '@/lib/date'
import {
  getCycleInfo,
  getDailyAffirmation,
  getDailyWellness,
  getGardenState,
  getLoggedSymptoms,
  getWeekSummary,
  moodLabel,
  PHASE_META,
  SEVERITY_WORDS,
} from '@/lib/health'
import { getDailyFoodScore, mealCategoryTotals, MEAL_CATEGORY_META, mealsForDate, rateMeal } from '@/lib/nutrition'
import { useLuna } from '@/lib/store'
import { cn } from '@/lib/utils'
import { WellnessGarden } from '@/components/wellness-garden'

const SIGNAL_COLOURS: Record<string, string> = {
  nutrition: 'var(--sage)',
  hydration: 'var(--lavender)',
  movement: 'var(--terracotta)',
  sleep: 'var(--plum)',
  habits: 'var(--sage-deep)',
}

function ratingBadgeClass(score: number): string {
  if (score >= 7.5) return 'bg-sage-soft text-sage-deep'
  if (score >= 5.5) return 'bg-beige text-foreground/75'
  return 'bg-terracotta-soft text-terracotta-deep'
}

function LifeRow({
  icon: Icon,
  label,
  value,
  isEmpty,
}: {
  icon: typeof Moon
  label: string
  value: string
  isEmpty?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="flex min-w-0 items-center gap-2.5 text-sm text-foreground/80">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-foreground/65">
          <Icon className="size-4" />
        </span>
        {label}
      </span>
      <span className={cn('truncate text-right text-sm', isEmpty ? 'text-muted-foreground' : 'font-medium text-foreground')}>
        {value}
      </span>
    </div>
  )
}

export function Dashboard() {
  const { data, addWater, toggleAffirmation } = useLuna()
  const [checkInOpen, setCheckInOpen] = useState(false)
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
  }, [])

  const today = todayKey()
  const profile = data.profile
  const greeting = now ? greetingForHour(now.getHours()) : 'Hello'
  const dateLabel = now ? formatDateLong(now) : 'Your space'
  const wellness = getDailyWellness(data, today)
  const cycle = getCycleInfo(data, today)
  const foodScore = getDailyFoodScore(data, today)
  const meals = mealsForDate(data, today)
  const grouped = mealCategoryTotals(meals)
  const log = data.logs[today]
  const garden = getGardenState(data, today)
  const affirmation = getDailyAffirmation(today)
  const affirmationSaved = data.savedAffirmations.includes(affirmation)
  const loggedSymptoms = getLoggedSymptoms(log)
  const weekDays = lastNDays(7, today)
  const weekSummary = getWeekSummary(data, today)
  const prevSummary = getWeekSummary(data, addDaysKey(today, -7))
  const trend = weekDays.map((day) => {
    const w = getDailyWellness(data, day)
    return { label: weekdayNarrow(day), wellness: w.hasAny ? w.score : null }
  })
  const hasTrend = trend.some((point) => point.wellness !== null)
  const activityMinutes = (log?.activities ?? []).reduce((sum, a) => sum + a.minutes, 0)
  const steps = (log?.activities ?? []).reduce((sum, a) => sum + a.steps, 0)
  const sleepMins = log?.sleep ? sleepDurationMinutes(log.sleep.bedtime, log.sleep.wakeTime) : null
  const habitsDone = data.habits.filter((h) => log?.habits?.[h.id]).length
  const blurClass = data.settings.privacy.blurScores ? 'inline-block blur-[7px] transition duration-300 hover:blur-0' : ''

  const symptomDelta =
    weekSummary.symptomAvg !== null && prevSummary.symptomAvg !== null
      ? Math.round((weekSummary.symptomAvg - prevSummary.symptomAvg) * 10) / 10
      : null
  const symptomText =
    weekSummary.symptomAvg === null
      ? 'No symptoms logged this week'
      : symptomDelta === null
        ? 'Not enough history yet'
        : symptomDelta <= -0.4
          ? 'A little lighter than last week'
          : symptomDelta >= 0.4
            ? 'A little more noticeable than last week'
            : 'About the same as last week'

  const scoreWord = wellness.hasAny ? wellness.rating : "Let's start gently"
  const scoreNote = wellness.hasAny
    ? wellness.ratingNote
    : 'Log a meal, a glass of water or a check-in to see your daily score.'

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">{dateLabel}</p>
          <h1 className="display mt-2 text-4xl sm:text-5xl">
            {greeting}, {profile.name || 'friend'}.
          </h1>
          <p className="mt-2 text-base text-muted-foreground">{"Let's take care of you today."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="sage">
            <Leaf className="size-3" />
            {cycle.hasData && cycle.cycleDay ? `Cycle day ${cycle.cycleDay}` : 'Cycle not tracked yet'}
          </Chip>
          {cycle.phase && (
            <Chip tone="lavender">
              <Moon className="size-3" />
              {PHASE_META[cycle.phase].short} phase · estimate
            </Chip>
          )}
        </div>
      </header>

      {/* Quick actions */}
      <section aria-label="Quick actions" className="no-print flex flex-wrap gap-2">
        <LinkButton href="/food?add=1" size="lg" className="h-10 rounded-full px-4">
          <UtensilsCrossed data-icon="inline-start" />
          Log a meal
        </LinkButton>
        <LinkButton href="/periods?log=1" variant="outline" size="lg" className="h-10 rounded-full bg-card px-4">
          <CalendarDays data-icon="inline-start" />
          Log a period
        </LinkButton>
        <LinkButton href="/symptoms" variant="outline" size="lg" className="h-10 rounded-full bg-card px-4">
          <Activity data-icon="inline-start" />
          Record symptoms
        </LinkButton>
        <Button variant="outline" size="lg" className="h-10 rounded-full bg-card px-4" onClick={() => addWater(today, 250)}>
          <Droplets data-icon="inline-start" />
          Log water +250 ml
        </Button>
        <Button variant="outline" size="lg" className="h-10 rounded-full bg-card px-4" onClick={() => setCheckInOpen(true)}>
          {log?.checkInDone ? <Check data-icon="inline-start" /> : <ClipboardCheck data-icon="inline-start" />}
          {log?.checkInDone ? 'Check-in done' : 'Daily check-in'}
        </Button>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Wellness score */}
        <Card className="lg:col-span-5 rounded-[1.9rem] bg-gradient-to-br from-card via-card to-sage-soft/50 ring-0 shadow-[0_26px_60px_-42px_rgba(52,58,53,0.5)] [--card-spacing:1.25rem]">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Daily wellness</p>
              <CardTitle className="display mt-1 text-2xl font-medium">How today is going</CardTitle>
            </div>
            {wellness.provisional && <Chip tone="lavender">Provisional</Chip>}
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="flex items-center gap-5">
              <ScoreRing
                value={wellness.hasAny ? wellness.score : 0}
                size={128}
                stroke={11}
                tone={wellness.score >= 75 ? 'sage' : wellness.score >= 50 ? 'terracotta' : 'lavender'}
                ariaLabel={`Daily wellness score ${wellness.hasAny ? wellness.score : 'not yet available'} out of 100`}
              >
                <span className={cn('display text-[2.15rem] leading-none', blurClass)}>{wellness.hasAny ? wellness.score : '—'}</span>
                <span className="mt-1 text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">of 100</span>
              </ScoreRing>
              <div className="min-w-0">
                <p className="display text-2xl leading-tight">{scoreWord}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{scoreNote}</p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {wellness.items.map((item) => (
                <div key={item.key} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span>{item.label}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {item.score === null ? 'Not logged' : `${item.score}/100`}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    {item.score !== null && (
                      <div
                        className="h-full rounded-full transition-[width] duration-700"
                        style={{ width: `${item.score}%`, backgroundColor: SIGNAL_COLOURS[item.key] }}
                      />
                    )}
                  </div>
                  <span className="text-[0.7rem] text-muted-foreground">{item.detail}</span>
                </div>
              ))}
            </div>

            {wellness.provisional && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Based only on what you have logged so far. Missing areas are never counted against you.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Cycle */}
        <Card className="lg:col-span-4 rounded-[1.9rem] ring-0 border border-border/70 [--card-spacing:1.25rem]">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Menstrual cycle</p>
              <CardTitle className="display mt-1 text-2xl font-medium">Your rhythm</CardTitle>
            </div>
            <Link href="/periods" className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground/75 transition-colors hover:bg-beige hover:text-foreground">
              Tracker <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!cycle.hasData ? (
              <EmptyState
                icon={CalendarDays}
                title="Your cycle, gently mapped"
                description="Add your last period start to see your cycle day, estimated phases and next period."
              >
                <LinkButton href="/periods?log=1" size="sm" className="rounded-full">
                  Log your last period
                </LinkButton>
              </EmptyState>
            ) : (
              <>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Cycle day</p>
                    <p className={cn('display text-6xl leading-none', blurClass)}>{cycle.cycleDay}</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {cycle.phase ? `${PHASE_META[cycle.phase].label} · estimate` : ''}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="text-xs text-muted-foreground">Next period</p>
                    <p className="mt-0.5 font-medium">{cycle.nextExpected ? formatShort(cycle.nextExpected) : '—'}</p>
                    {cycle.overdue && cycle.daysDelayed ? (
                      <p className="mt-1 text-xs text-terracotta-deep">{cycle.daysDelayed} day{cycle.daysDelayed === 1 ? '' : 's'} later</p>
                    ) : cycle.daysRemaining === 0 ? (
                      <p className="mt-1 text-xs text-sage-deep">Expected today</p>
                    ) : cycle.daysRemaining !== undefined ? (
                      <p className="mt-1 text-xs text-muted-foreground">in {cycle.daysRemaining} day{cycle.daysRemaining === 1 ? '' : 's'}</p>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl bg-beige/60 p-4 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Last period</p>
                    <p className="mt-0.5 font-medium">{cycle.lastStart ? formatShort(cycle.lastStart) : '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Average cycle</p>
                    <p className="mt-0.5 font-medium">{cycle.avgCycleLength} days</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Period duration</p>
                    <p className="mt-0.5 font-medium">{cycle.periodDuration} days</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Cycle history</p>
                    <p className="mt-0.5 font-medium">{cycle.history.lengths.length} completed</p>
                  </div>
                </div>

                {cycle.overdue && cycle.daysDelayed ? (
                  <SoftNote tone="terracotta" icon={Info}>
                    Your period is {cycle.daysDelayed} day{cycle.daysDelayed === 1 ? '' : 's'} later than the estimate. A
                    delayed period is not necessarily PCOS — predictions are only a guide. If pregnancy is possible,
                    consider a test.
                  </SoftNote>
                ) : (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {cycle.phase ? PHASE_META[cycle.phase].description : ''}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Affirmation */}
        {data.settings.privacy.showAffirmation && (
          <Card className="lg:col-span-3 rounded-[1.9rem] border-0 bg-plum text-primary-foreground ring-0 [--card-spacing:1.25rem]">
            <CardContent className="flex h-full flex-col justify-between gap-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-blush">
                  <Flower2 className="size-4" /> Daily affirmation
                </span>
                <button
                  type="button"
                  onClick={() => toggleAffirmation(affirmation)}
                  aria-label={affirmationSaved ? 'Remove affirmation from favourites' : 'Save affirmation to favourites'}
                  aria-pressed={affirmationSaved}
                  className={cn(
                    'grid size-9 place-items-center rounded-full transition-colors',
                    affirmationSaved ? 'bg-blush text-plum' : 'bg-primary-foreground/10 text-primary-foreground/80 hover:bg-primary-foreground/20',
                  )}
                >
                  <Heart className={cn('size-4', affirmationSaved && 'fill-current')} />
                </button>
              </div>
              <p className="display text-[1.9rem] italic leading-[1.15]">&ldquo;{affirmation}&rdquo;</p>
              <div className="flex items-end justify-between gap-2">
                <p className="text-xs leading-relaxed text-primary-foreground/65">
                  {affirmationSaved ? 'Saved to your favourites.' : 'A new one each day. Save the ones that stay with you.'}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Today's nutrition */}
        <Card className="lg:col-span-5 rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Today&apos;s nutrition</p>
              <CardTitle className="display mt-1 text-2xl font-medium">
                {foodScore.hasData ? `${foodScore.score}/100 · ${foodScore.word}` : 'Your plate today'}
              </CardTitle>
            </div>
            <Link href="/food" className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground/75 transition-colors hover:bg-beige hover:text-foreground">
              Diary <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!foodScore.hasData ? (
              <EmptyState
                icon={UtensilsCrossed}
                title="Nothing logged yet"
                description="Add your first meal to see protein, fibre, hydration and a gentle meal rating."
              >
                <LinkButton href="/food?add=1" size="sm" className="rounded-full">
                  Log a meal
                </LinkButton>
              </EmptyState>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Chip tone="sage">
                    {meals.length} meal{meals.length === 1 ? '' : 's'} logged
                  </Chip>
                  {foodScore.provisional && <Chip tone="terracotta">Provisional score</Chip>}
                  {foodScore.avgMealRating !== null && (
                    <Chip tone="neutral">Avg meal rating {foodScore.avgMealRating}/10</Chip>
                  )}
                  <Chip tone="neutral">
                    {foodScore.totals.vegServings} veg · {foodScore.totals.fruitServings} fruit
                  </Chip>
                </div>
                {foodScore.provisional && (
                  <p className="-mt-2 text-xs leading-relaxed text-muted-foreground">
                    This score is provisional while some meals or hydration details are still unlogged.
                  </p>
                )}

                <div className="flex flex-col gap-3">
                  <Meter
                    label="Protein"
                    value={foodScore.totals.protein}
                    max={profile.proteinTarget}
                    valueLabel={`${foodScore.totals.protein}g of ${profile.proteinTarget}g`}
                    tone="sage"
                  />
                  <Meter
                    label="Fibre"
                    value={foodScore.totals.fibre}
                    max={profile.fibreTarget}
                    valueLabel={`${foodScore.totals.fibre}g of ${profile.fibreTarget}g`}
                    tone="terracotta"
                  />
                  <Meter
                    label="Water"
                    value={log?.waterMl ?? 0}
                    max={profile.waterGoalMl}
                    valueLabel={`${log?.waterMl ?? 0}ml of ${profile.waterGoalMl}ml`}
                    tone="lavender"
                  />
                </div>

                <ul className="flex flex-col divide-y divide-border/60 rounded-2xl bg-beige/45 px-4">
                  {meals.slice(0, 4).map((meal) => {
                    const mealRating = rateMeal(meal)
                    const rating = mealRating.score
                    return (
                      <li key={meal.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">
                            {MEAL_CATEGORY_META[meal.category].label} · {meal.time}
                          </p>
                          <p className="truncate text-sm font-medium">{meal.name}</p>
                        </div>
                        <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums', ratingBadgeClass(rating))}>
                          {mealRating.hasNutritionData ? `${rating}/10` : '—'}
                        </span>
                      </li>
                    )
                  })}
                </ul>
                {Object.values(grouped).every((list) => list.length === 0) ? null : (
                  <p className="text-xs text-muted-foreground">
                    {meals.length > 4 ? `+ ${meals.length - 4} more logged today. ` : ''}
                    Gentle aim: protein with every meal, vegetables most days.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Symptoms */}
        <Card className="lg:col-span-3 rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Symptoms</p>
              <CardTitle className="display mt-1 text-2xl font-medium">Today&apos;s body notes</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {loggedSymptoms.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No symptoms logged today"
                description="Quiet days are worth noticing too. Add anything you feel."
              >
                <LinkButton href="/symptoms" variant="outline" size="sm" className="rounded-full">
                  Record symptoms
                </LinkButton>
              </EmptyState>
            ) : (
              <>
                <ul className="flex flex-col gap-2.5">
                  {loggedSymptoms.slice(0, 6).map((symptom) => (
                    <li key={symptom.key} className="flex items-center justify-between gap-3">
                      <span className="min-w-0 truncate text-sm">{symptom.label}</span>
                      <span className="flex shrink-0 items-center gap-1" aria-label={`${symptom.label}: ${SEVERITY_WORDS[symptom.severity]} (${symptom.severity} of 5)`}>
                        {[1, 2, 3, 4, 5].map((dot) => (
                          <span
                            key={dot}
                            className={cn('size-1.5 rounded-full', dot <= symptom.severity ? 'bg-terracotta' : 'bg-muted')}
                          />
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
                {log?.symptomNotes && <p className="text-xs italic leading-relaxed text-muted-foreground">&ldquo;{log.symptomNotes}&rdquo;</p>}
                <Link href="/symptoms" className="inline-flex items-center gap-1 text-xs font-medium text-plum">
                  Open symptom journal <ArrowRight className="size-3.5" />
                </Link>
              </>
            )}
          </CardContent>
        </Card>

        {/* Lifestyle */}
        <Card className="lg:col-span-4 flex flex-col rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Lifestyle</p>
              <CardTitle className="display mt-1 text-2xl font-medium">Care beyond the plate</CardTitle>
            </div>
            <Link href="/lifestyle" className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground/75 transition-colors hover:bg-beige hover:text-foreground">
              Open <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col divide-y divide-border/60">
            <LifeRow
              icon={Moon}
              label="Sleep"
              value={log?.sleep ? `${formatHoursMinutes(sleepMins ?? 0)} · quality ${log.sleep.quality}/5` : 'Not logged'}
              isEmpty={!log?.sleep}
            />
            <LifeRow
              icon={Footprints}
              label="Movement"
              value={
                log?.activities?.length
                  ? `${activityMinutes} min${steps ? ` · ${steps.toLocaleString('en-IN')} steps` : ''}`
                  : 'Not logged'
              }
              isEmpty={!log?.activities?.length}
            />
            <LifeRow icon={Droplets} label="Water" value={`${log?.waterMl ?? 0} ml of ${profile.waterGoalMl} ml`} isEmpty={!log?.waterMl} />
            <LifeRow icon={Wind} label="Stress" value={typeof log?.stress === 'number' ? `${log.stress}/5` : 'Not logged'} isEmpty={typeof log?.stress !== 'number'} />
            <LifeRow icon={Heart} label="Mood" value={log?.mood ? moodLabel(log.mood) : 'Not logged'} isEmpty={!log?.mood} />
            <LifeRow
              icon={Check}
              label="Gentle habits"
              value={`${habitsDone} of ${data.habits.length} today`}
              isEmpty={habitsDone === 0}
            />
          </CardContent>
        </Card>

        {/* Weekly summary */}
        <Card className="lg:col-span-7 rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <p className="eyebrow">This week</p>
              <CardTitle className="display mt-1 text-2xl font-medium">Seven-day rhythm</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatShort(weekDays[0])} – {formatShort(today)}
              </p>
            </div>
            <Link href="/insights" className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground/75 transition-colors hover:bg-beige hover:text-foreground">
              Weekly report <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {hasTrend ? (
              <TrendChart
                data={trend}
                series={[{ key: 'wellness', label: 'Wellness score', color: 'var(--sage)' }]}
                height={186}
                yMin={0}
                yMax={100}
              />
            ) : (
              <EmptyState
                icon={Leaf}
                title="Your trend will appear here"
                description="As you log meals, sleep and habits over the next few days, your wellness trend starts to take shape."
              />
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-beige/55 p-4">
                <p className="text-xs text-muted-foreground">Nutrition consistency</p>
                <p className="display mt-1 text-2xl">{weekSummary.mealsLoggedDays}<span className="text-base text-muted-foreground"> / 7 days</span></p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {weekSummary.avgFoodScore !== null ? `Avg food score ${weekSummary.avgFoodScore}/100` : 'No meals logged yet'}
                </p>
              </div>
              <div className="rounded-2xl bg-beige/55 p-4">
                <p className="text-xs text-muted-foreground">Symptoms</p>
                <p className="display mt-1 text-2xl">{weekSummary.symptomAvg !== null ? `${weekSummary.symptomAvg}/5` : '—'}</p>
                <p className="mt-1 text-xs text-muted-foreground">{symptomText}</p>
              </div>
              <div className="rounded-2xl bg-beige/55 p-4">
                <p className="text-xs text-muted-foreground">Cycle</p>
                <p className="display mt-1 text-2xl">{cycle.hasData ? `Day ${cycle.cycleDay}` : '—'}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {cycle.hasData && cycle.nextExpected
                    ? cycle.overdue && cycle.daysDelayed
                      ? `${cycle.daysDelayed}d later than estimate`
                      : `Next expected ${formatShort(cycle.nextExpected)}`
                    : 'Log a period to begin'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Wellness garden */}
        {data.settings.privacy.showGarden && (
          <Card className="lg:col-span-5 rounded-[1.9rem] bg-gradient-to-b from-card via-card to-sage-soft/40 ring-0 border-0 shadow-[0_26px_60px_-42px_rgba(52,58,53,0.45)] [--card-spacing:1.25rem]">
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Wellness garden</p>
                <CardTitle className="display mt-1 text-2xl font-medium">{garden.label}</CardTitle>
              </div>
              <Chip tone="sage">
                <Sprout className="size-3" /> Grows with care
              </Chip>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <WellnessGarden state={garden} className="mx-auto w-full max-w-[19rem]" />
              <SoftNote tone="sage" icon={Leaf}>
                {garden.hint}
              </SoftNote>
              <p className="text-center text-[0.7rem] leading-relaxed text-muted-foreground">
                Water grows leaves, balanced meals bring flowers, movement adds branches and rest helps it glow. It never
                depends on weight or symptoms.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      <CheckInDialog open={checkInOpen} onOpenChange={setCheckInOpen} />
      <p className="no-print text-center text-xs text-muted-foreground">
        {relativeDayLabel(today, today)} · Your records sync privately to your account. Export a backup from Settings.
      </p>
    </div>
  )
}
