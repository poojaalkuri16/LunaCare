'use client'

import { BookOpen, Check, Heart, Info, Minus, Printer, ShieldCheck, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BarSeries, TrendChart } from '@/components/charts'
import { Chip, EmptyState, PageHeader, SoftNote } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { addDaysKey, formatMedium, formatShort, lastNDays, todayKey, weekdayNarrow } from '@/lib/date'
import { printReport } from '@/lib/export'
import {
  EDUCATION,
  getDailyWellness,
  getSymptomTotal,
  getWeeklyReport,
  hasSymptomData,
  PHASE_META,
  SAFETY_REMINDERS,
  type EducationArticle,
} from '@/lib/health'
import { getDailyFoodScore, mealsForDate, sumNutrition } from '@/lib/nutrition'
import { useLuna } from '@/lib/store'
import { cn } from '@/lib/utils'

function Delta({ value, suffix = '', lowerIsBetter = false }: { value: number | null; suffix?: string; lowerIsBetter?: boolean }) {
  if (value === null) return null
  if (Math.abs(value) < 0.05) {
    return (
      <span className="inline-flex items-center gap-1 text-[0.7rem] text-muted-foreground">
        <Minus className="size-3" /> same as last week
      </span>
    )
  }
  const up = value > 0
  const good = lowerIsBetter ? !up : up
  return (
    <span className={cn('inline-flex items-center gap-1 text-[0.7rem] font-medium', good ? 'text-sage-deep' : 'text-terracotta-deep')}>
      {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {up ? '+' : ''}
      {value}
      {suffix} vs last week
    </span>
  )
}

function ReportRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-sm text-foreground/80">{label}</p>
        {note && <p className="text-[0.7rem] text-muted-foreground">{note}</p>}
      </div>
      <p className="shrink-0 text-right text-sm font-medium tabular-nums">{value}</p>
    </div>
  )
}

export function InsightsView() {
  const { data, markReportRead, toggleAffirmation } = useLuna()
  const today = todayKey()
  const profile = data.profile
  const report = useMemo(() => getWeeklyReport(data, today), [data, today])
  const s = report.summary
  const cycle = s.cycle
  const reportRead = data.completedReports.includes(s.start)
  const [activeArticle, setActiveArticle] = useState<EducationArticle | null>(null)

  const wellnessTrend = useMemo(
    () =>
      lastNDays(30, today).map((day) => {
        const wellness = getDailyWellness(data, day)
        return { label: formatShort(day), wellness: wellness.hasAny ? wellness.score : null }
      }),
    [data, today],
  )
  const foodTrend = useMemo(
    () =>
      lastNDays(14, today).map((day) => {
        const food = getDailyFoodScore(data, day)
        return { label: formatShort(day), food: food.hasData ? food.score : null }
      }),
    [data, today],
  )
  const macroTrend = useMemo(
    () =>
      lastNDays(14, today).map((day) => {
        const meals = mealsForDate(data, day)
        const totals = sumNutrition(meals)
        return {
          label: formatShort(day),
          protein: meals.length ? totals.protein : null,
          fibre: meals.length ? totals.fibre : null,
        }
      }),
    [data, today],
  )
  const symptomTrend = useMemo(
    () =>
      lastNDays(30, today).map((day) => {
        const log = data.logs[day]
        return { label: formatShort(day), severity: hasSymptomData(log) ? getSymptomTotal(log) : null }
      }),
    [data, today],
  )
  const habitWeeks = useMemo(
    () =>
      [3, 2, 1, 0]
        .map((weeksAgo) => {
          const end = addDaysKey(today, -7 * weeksAgo)
          const weekDays = lastNDays(7, end)
          let sum = 0
          let count = 0
          for (const day of weekDays) {
            const log = data.logs[day]
            if (!log || !data.habits.length) continue
            if (!Object.values(log.habits ?? {}).some(Boolean) && !log.checkInDone) continue
            const completed = data.habits.filter((habit) => log.habits?.[habit.id]).length
            sum += completed / data.habits.length
            count += 1
          }
          return {
            label: weeksAgo === 0 ? 'This week' : weeksAgo === 1 ? 'Last week' : `${weeksAgo} wks ago`,
            value: count ? Math.round((sum / count) * 100) : 0,
          }
        }),
    [data, today],
  )
  const weekDayWellness = useMemo(
    () =>
      lastNDays(7, today).map((day) => {
        const wellness = getDailyWellness(data, day)
        return { label: weekdayNarrow(day), wellness: wellness.hasAny ? wellness.score : null }
      }),
    [data, today],
  )

  const hasWellness = wellnessTrend.some((point) => point.wellness !== null)
  const hasFood = foodTrend.some((point) => point.food !== null)
  const hasMacro = macroTrend.some((point) => point.protein !== null)
  const hasSymptoms = symptomTrend.some((point) => point.severity !== null)
  const hasHabits = habitWeeks.some((point) => point.value > 0)
  const topSymptoms = s.symptoms.slice(0, 4)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Insights & Progress"
        title="A weekly look back, kindly."
        description="A gentle analysis of your last seven days — nutrition, lifestyle, symptoms and cycle — with what went well and three small ideas for the week ahead."
      >
        <Button variant="outline" className="rounded-full bg-card" onClick={printReport}>
          <Printer data-icon="inline-start" />
          Export weekly report (PDF)
        </Button>
      </PageHeader>

      {/* Weekly report (print area) */}
      <section className="print-area rounded-[1.9rem] border border-border/70 bg-card p-5 sm:p-7" aria-label="Weekly PCOS wellness report">
        <div className="mb-5 hidden border-b border-border pb-4 print:block">
          <p className="display text-3xl">LunaCare — Weekly Wellness Report</p>
          <p className="mt-1 text-sm">
            {formatMedium(s.start)} – {formatMedium(s.end)} · {profile.name} · Generated {formatMedium(today)}
          </p>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="eyebrow">Weekly PCOS wellness report</p>
            <h2 className="display mt-1 text-3xl sm:text-4xl">
              {formatShort(s.start)} – {formatShort(s.end)}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Analysed from the seven days ending {formatMedium(s.end)}. Only your real logs are used.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            {reportRead ? (
              <Chip tone="sage">
                <Check className="size-3" /> Report read
              </Chip>
            ) : (
              <Button size="sm" variant="outline" className="rounded-full bg-card" onClick={() => markReportRead(s.start)}>
                <Check data-icon="inline-start" />
                Mark as read
              </Button>
            )}
            <Button size="sm" className="rounded-full" onClick={printReport}>
              <Printer data-icon="inline-start" />
              Export PDF
            </Button>
          </div>
        </div>

        {/* At a glance */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: 'Average wellness',
              value: s.avgWellness !== null ? `${s.avgWellness}/100` : '—',
              delta: <Delta value={report.deltas.wellness} />,
            },
            {
              label: 'Average food score',
              value: s.avgFoodScore !== null ? `${s.avgFoodScore}/100` : '—',
              delta: <Delta value={report.deltas.foodScore} />,
            },
            {
              label: 'Average sleep',
              value: s.avgSleepHrs !== null ? `${s.avgSleepHrs}h` : '—',
              delta: <Delta value={report.deltas.sleep} suffix="h" />,
            },
            {
              label: 'Average symptom severity',
              value: s.symptomAvg !== null ? `${s.symptomAvg}/5` : '—',
              delta: <Delta value={report.deltas.symptoms} lowerIsBetter />,
            },
          ].map((tile) => (
            <div key={tile.label} className="rounded-2xl bg-beige/55 p-4">
              <p className="text-xs text-muted-foreground">{tile.label}</p>
              <p className="display mt-1 text-3xl leading-none">{tile.value}</p>
              <div className="mt-1.5 min-h-4">{tile.delta}</div>
            </div>
          ))}
        </div>

        {/* Detailed sections */}
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-border/70 p-4 sm:p-5">
            <h3 className="display text-xl">Nutrition</h3>
            <div className="mt-2 divide-y divide-border/50">
              <ReportRow label="Average food score" value={s.avgFoodScore !== null ? `${s.avgFoodScore}/100` : 'Not logged'} />
              <ReportRow label="Meals logged" value={`${s.mealsLoggedDays} of 7 days`} note={`${s.mealsCount} meal${s.mealsCount === 1 ? '' : 's'} in total`} />
              <ReportRow label="Average protein" value={s.avgProtein !== null ? `${s.avgProtein}g` : '—'} note={`Gentle target ${profile.proteinTarget}g`} />
              <ReportRow label="Average fibre" value={s.avgFibre !== null ? `${s.avgFibre}g` : '—'} note={`Target ${profile.fibreTarget}g`} />
              <ReportRow label="Hydration" value={s.avgWater !== null ? `${s.avgWater} ml` : 'Not logged'} note={`Goal ${profile.waterGoalMl} ml`} />
              <ReportRow label="Average meal rating" value={s.avgMealRating !== null ? `${s.avgMealRating}/10` : '—'} />
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 p-4 sm:p-5">
            <h3 className="display text-xl">Lifestyle</h3>
            <div className="mt-2 divide-y divide-border/50">
              <ReportRow label="Sleep" value={s.avgSleepHrs !== null ? `${s.avgSleepHrs}h` : 'Not logged'} note={s.avgSleepQuality !== null ? `Quality ${s.avgSleepQuality}/5 · ${s.sleepDays} nights logged` : 'No sleep logs'} />
              <ReportRow label="Movement" value={`${s.activityMins} min`} note={s.activityDays > 0 ? `${s.activityDays} active day${s.activityDays === 1 ? '' : 's'}${s.avgSteps ? ` · avg ${s.avgSteps.toLocaleString('en-IN')} steps` : ''}` : 'No activity logged'} />
              <ReportRow label="Stress" value={s.avgStress !== null ? `${s.avgStress}/5` : 'Not logged'} />
              <ReportRow label="Habit completion" value={s.habitConsistency !== null ? `${s.habitConsistency}%` : 'Not marked'} note={`${s.habitDays} day${s.habitDays === 1 ? '' : 's'} with habits marked`} />
              <ReportRow label="Daily check-ins" value={`${s.checkInDays} of 7 days`} />
              <ReportRow label="Weekly wellness trend" value={hasWellness ? 'See chart below' : 'Not enough data'} />
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 p-4 sm:p-5">
            <h3 className="display text-xl">Symptoms</h3>
            {topSymptoms.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No symptoms were logged in this window.</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  Average severity across all ratings: <span className="font-medium text-foreground">{s.symptomAvg ?? '—'}/5</span>{' '}
                  · logged on {s.symptomDaysLogged} day{s.symptomDaysLogged === 1 ? '' : 's'}.
                </p>
                <div className="mt-2 divide-y divide-border/50">
                  {topSymptoms.map((symptom) => (
                    <ReportRow
                      key={symptom.key}
                      label={symptom.label}
                      value={`${symptom.avg}/5`}
                      note={`Logged on ${symptom.days} day${symptom.days === 1 ? '' : 's'} · ${symptom.avg >= 2.5 ? 'more noticeable' : symptom.avg >= 1 ? 'mild' : 'very light'}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="rounded-2xl border border-border/70 p-4 sm:p-5">
            <h3 className="display text-xl">Menstrual health</h3>
            {cycle.hasData ? (
              <div className="mt-2 divide-y divide-border/50">
                <ReportRow label="Current cycle day" value={`Day ${cycle.cycleDay}`} note={cycle.phase ? `${PHASE_META[cycle.phase].label} · estimate` : undefined} />
                <ReportRow label="Last period start" value={cycle.lastStart ? formatMedium(cycle.lastStart) : '—'} />
                <ReportRow label="Estimated next period" value={cycle.nextExpected ? formatMedium(cycle.nextExpected) : '—'} />
                <ReportRow
                  label="Cycle delay"
                  value={cycle.overdue && cycle.daysDelayed ? `${cycle.daysDelayed} day${cycle.daysDelayed === 1 ? '' : 's'} later than estimate` : 'None — within estimate'}
                />
                <ReportRow
                  label="Cycle history"
                  value={
                    cycle.history.lengths.length > 0
                      ? `${cycle.history.average} day average`
                      : 'No completed cycles yet'
                  }
                  note={
                    cycle.history.lengths.length > 0
                      ? `Range ${cycle.history.shortest}–${cycle.history.longest} days (variation ${cycle.history.variability} days) · ${cycle.history.lengths.length} completed cycles`
                      : undefined
                  }
                />
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No periods logged yet. Add your last period start in the Period Tracker.</p>
            )}
          </div>
        </div>

        {/* Reflections */}
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl bg-sage-soft/60 p-4">
            <h3 className="flex items-center gap-2 text-sm font-medium text-sage-deep">
              <Check className="size-4" /> What went well
            </h3>
            <ul className="mt-2.5 flex flex-col gap-2">
              {report.wentWell.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm leading-relaxed text-foreground/80">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-sage-deep" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl bg-beige/70 p-4">
            <h3 className="flex items-center gap-2 text-sm font-medium text-terracotta-deep">
              <Sparkles className="size-4" /> Areas to improve, gently
            </h3>
            {report.improve.length === 0 ? (
              <p className="mt-2.5 text-sm leading-relaxed text-foreground/75">
                Nothing stands out this week — your logged areas look steady. Keep listening to how you feel.
              </p>
            ) : (
              <ul className="mt-2.5 flex flex-col gap-2">
                {report.improve.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm leading-relaxed text-foreground/80">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-terracotta" />
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-2xl bg-lavender-soft/70 p-4">
            <h3 className="flex items-center gap-2 text-sm font-medium text-plum">
              <BookOpen className="size-4" /> Three practical suggestions
            </h3>
            <ol className="mt-2.5 flex flex-col gap-2">
              {report.suggestions.map((item, index) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/80">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-plum text-[0.65rem] font-medium text-primary-foreground">
                    {index + 1}
                  </span>
                  {item}
                </li>
              ))}
            </ol>
          </div>
        </div>

        {report.missing.length > 0 && (
          <div className="mt-5 rounded-2xl border border-dashed border-border px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground/80">
              <Info className="size-4 text-muted-foreground" /> Information still missing
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {report.missing.map((item) => (
                <Chip key={item} tone="neutral">
                  {item}
                </Chip>
              ))}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Missing logs are simply noted, never held against you. A little more data makes next week&apos;s report
              clearer.
            </p>
          </div>
        )}

        <p className="mt-5 border-t border-border/60 pt-3 text-xs leading-relaxed text-muted-foreground">
          Prepared by you from your own logs in LunaCare. This report supports self-awareness and doctor conversations —
          it is not a diagnosis or medical advice. PCOS cannot be cured through diet.
        </p>
      </section>

      {/* Trends */}
      <div>
        <div className="mb-3">
          <p className="eyebrow">Progress over time</p>
          <h2 className="display mt-1 text-2xl sm:text-3xl">Your trends, using only your data</h2>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
            <CardHeader>
              <CardTitle className="display text-xl font-medium">Wellness score · last 30 days</CardTitle>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span>This week&apos;s rhythm</span>
                <span className="text-foreground/70">
                  Avg {s.avgWellness ?? '—'} / 100
                </span>
              </div>
            </CardHeader>
            <CardContent>
              {hasWellness ? (
                <TrendChart
                  data={wellnessTrend}
                  series={[{ key: 'wellness', label: 'Wellness score', color: 'var(--sage)' }]}
                  height={200}
                  yMin={0}
                  yMax={100}
                />
              ) : (
                <EmptyState icon={Sparkles} title="No wellness data yet" description="Log meals, water, sleep or habits to begin your trend." />
              )}
            </CardContent>
          </Card>

          <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
            <CardHeader>
              <CardTitle className="display text-xl font-medium">Daily food score · last 14 days</CardTitle>
              <div className="text-xs text-muted-foreground">
                Average {s.avgFoodScore ?? '—'} / 100 this week
              </div>
            </CardHeader>
            <CardContent>
              {hasFood ? (
                <TrendChart
                  data={foodTrend}
                  series={[{ key: 'food', label: 'Food score', color: 'var(--terracotta)' }]}
                  height={200}
                  yMin={0}
                  yMax={100}
                />
              ) : (
                <EmptyState icon={Sparkles} title="No meals logged yet" description="Your food score trend will appear after you log a few meals." />
              )}
            </CardContent>
          </Card>

          <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
            <CardHeader>
              <CardTitle className="display text-xl font-medium">Protein &amp; fibre · last 14 days</CardTitle>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-sage" /> Protein (target {profile.proteinTarget}g)</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-terracotta" /> Fibre (target {profile.fibreTarget}g)</span>
              </div>
            </CardHeader>
            <CardContent>
              {hasMacro ? (
                <TrendChart
                  data={macroTrend}
                  series={[
                    { key: 'protein', label: 'Protein (g)', color: 'var(--sage)' },
                    { key: 'fibre', label: 'Fibre (g)', color: 'var(--terracotta)' },
                  ]}
                  height={200}
                  yMin={0}
                />
              ) : (
                <EmptyState icon={Sparkles} title="No nutrition data yet" description="Log meals to compare protein and fibre with your gentle targets." />
              )}
            </CardContent>
          </Card>

          <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
            <CardHeader>
              <CardTitle className="display text-xl font-medium">Symptom severity · last 30 days</CardTitle>
              <div className="text-xs text-muted-foreground">
                Total severity per day (sum of your 0–5 ratings)
              </div>
            </CardHeader>
            <CardContent>
              {hasSymptoms ? (
                <TrendChart
                  data={symptomTrend}
                  series={[{ key: 'severity', label: 'Total severity', color: 'var(--plum)' }]}
                  height={200}
                  yMin={0}
                />
              ) : (
                <EmptyState icon={Sparkles} title="No symptoms logged yet" description="Rate symptoms on the Symptoms page to see how they change over time." />
              )}
            </CardContent>
          </Card>

          <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem] lg:col-span-2">
            <CardHeader>
              <CardTitle className="display text-xl font-medium">Habit consistency · last 4 weeks</CardTitle>
              <div className="text-xs text-muted-foreground">
                Average completion across all habits on days you engaged with them
              </div>
            </CardHeader>
            <CardContent>
              {hasHabits ? (
                <BarSeries data={habitWeeks} label="Habit completion" color="var(--sage)" height={200} domainMax={100} suffix="%" />
              ) : (
                <EmptyState icon={Sparkles} title="No habit marks yet" description="Tick a gentle habit on the Lifestyle page and your weekly consistency appears here." />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Education library */}
      <section aria-label="Health education library" className="flex flex-col gap-4">
        <div>
          <p className="eyebrow">Health library</p>
          <h2 className="display mt-1 text-2xl sm:text-3xl">Understand the why, calmly</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Short, plain-language reading on PCOS, hormones, nutrition, sleep, movement and screening. Educational only —
            never a prescription.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EDUCATION.map((article) => (
            <button
              key={article.id}
              type="button"
              onClick={() => setActiveArticle(article)}
              className="group flex flex-col justify-between gap-4 rounded-[1.6rem] border border-border/75 bg-card p-5 text-left transition-all duration-500 hover:-translate-y-0.5 hover:border-plum/25 hover:shadow-[0_24px_45px_-32px_rgba(89,68,91,0.5)]"
            >
              <div>
                <Chip tone="lavender">{article.category}</Chip>
                <h3 className="display mt-3 text-xl leading-snug">{article.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{article.summary}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-plum">
                <BookOpen className="size-3.5" /> Read · {article.readMinutes} min
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Saved affirmations & safety */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader>
            <p className="eyebrow">Words you saved</p>
            <CardTitle className="display text-2xl font-medium">Your affirmations</CardTitle>
          </CardHeader>
          <CardContent>
            {data.savedAffirmations.length === 0 ? (
              <EmptyState
                icon={Heart}
                title="No saved affirmations yet"
                description="On your Home page, tap the heart on any daily affirmation that stays with you — it will be kept here."
              />
            ) : (
              <ul className="flex flex-col gap-2.5">
                {data.savedAffirmations.map((text) => (
                  <li key={text} className="flex items-start justify-between gap-3 rounded-2xl bg-plum px-4 py-3.5 text-primary-foreground">
                    <p className="display text-lg italic leading-snug">&ldquo;{text}&rdquo;</p>
                    <button
                      type="button"
                      aria-label={`Remove affirmation: ${text}`}
                      onClick={() => toggleAffirmation(text)}
                      className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-primary-foreground/10 text-primary-foreground/80 transition-colors hover:bg-primary-foreground/20"
                    >
                      <Heart className="size-3.5 fill-current" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-[1.9rem] border border-border/70 bg-sage-soft/40 ring-0 [--card-spacing:1.25rem]">
          <CardHeader>
            <p className="eyebrow">Gentle reminders</p>
            <CardTitle className="display flex items-center gap-2 text-2xl font-medium">
              <ShieldCheck className="size-5 text-sage-deep" /> Health &amp; safety
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2.5">
              {SAFETY_REMINDERS.map((reminder) => (
                <li key={reminder} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/80">
                  <span className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full bg-card text-sage-deep">
                    <Check className="size-3" />
                  </span>
                  {reminder}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <SoftNote tone="lavender" icon={Info}>
        LunaCare is a personal wellness journal. It does not diagnose PCOS or any other condition, does not prescribe
        treatment, and never sends your health data anywhere.
      </SoftNote>

      <Dialog open={Boolean(activeArticle)} onOpenChange={(open) => !open && setActiveArticle(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          {activeArticle && (
            <>
              <DialogHeader>
                <Chip tone="lavender" className="w-fit">
                  {activeArticle.category} · {activeArticle.readMinutes} min read
                </Chip>
                <DialogTitle className="display mt-1 text-3xl font-medium leading-tight">{activeArticle.title}</DialogTitle>
                <DialogDescription>{activeArticle.summary}</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-3">
                {activeArticle.body.map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-relaxed text-foreground/80">
                    {paragraph}
                  </p>
                ))}
                <p className="rounded-2xl bg-beige/70 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  Educational information only — not medical advice. Discuss your own care with a qualified clinician.
                </p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
