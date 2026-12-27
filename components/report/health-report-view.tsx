'use client'

import { Check, Info, Plus, Printer, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Chip, PageHeader, SoftNote } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatMedium, lastNDays, todayKey } from '@/lib/date'
import { printReport } from '@/lib/export'
import {
  FLOW_OPTIONS,
  getCycleInfo,
  getSymptomAverages,
  getWeekSummary,
  PHASE_META,
} from '@/lib/health'
import { useLuna } from '@/lib/store'

function ReportRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <p className="text-sm text-foreground/80">{label}</p>
        {note && <p className="text-[0.7rem] text-muted-foreground">{note}</p>}
      </div>
      <p className="shrink-0 text-right text-sm font-medium tabular-nums">{value}</p>
    </div>
  )
}

function ReportSection({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  return (
    <section className="print-break rounded-2xl border border-border/70 p-4 sm:p-5">
      <h3 className="display text-2xl">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function HealthReportView() {
  const { data, setDoctorNotes, addReportQuestion, removeReportQuestion } = useLuna()
  const today = todayKey()
  const profile = data.profile
  const cycle = getCycleInfo(data, today)
  const week = useMemo(() => getWeekSummary(data, today), [data, today])
  const symptomAvgs = useMemo(
    () =>
      getSymptomAverages(data, lastNDays(30, today)).sort((a, b) => b.avg - a.avg || b.days - a.days),
    [data, today],
  )
  const [notes, setNotes] = useState(data.doctorNotes)
  const [question, setQuestion] = useState('')
  const [notesSaved, setNotesSaved] = useState(false)

  const journalQuestions = useMemo(
    () =>
      data.journal
        .filter((entry) => entry.questions.trim().length > 0)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((entry) => ({ date: entry.date, text: entry.questions.trim() })),
    [data.journal],
  )

  const historyRows = [...cycle.history.rows].reverse()
  const flowLabel = (value: string) => FLOW_OPTIONS.find((option) => option.key === value)?.label ?? value

  const medSummary = useMemo(() => {
    const grouped = new Map<string, { name: string; dosage: string; taken: number; skipped: number; latest: string }>()
    for (const record of data.medications) {
      const key = `${record.name}||${record.dosage}`
      const existing = grouped.get(key) ?? { name: record.name, dosage: record.dosage, taken: 0, skipped: 0, latest: record.date }
      if (record.status === 'taken') existing.taken += 1
      else existing.skipped += 1
      if (record.date > existing.latest) existing.latest = record.date
      grouped.set(key, existing)
    }
    return [...grouped.values()].sort((a, b) => b.latest.localeCompare(a.latest))
  }, [data.medications])

  const irregularityNotes = useMemo(() => {
    const notesList: string[] = []
    const lengths = cycle.history.lengths
    if (lengths.length >= 2) {
      notesList.push(
        `Logged cycle lengths ranged from ${cycle.history.shortest} to ${cycle.history.longest} days (a variation of ${cycle.history.variability} days) across ${lengths.length} completed cycles, with an average of ${cycle.history.average} days.`,
      )
      const outside = lengths.filter((length) => length < 21 || length > 35).length
      if (outside > 0) {
        notesList.push(`${outside} of the logged cycle${outside === 1 ? '' : 's'} fell outside the typical 21–35 day range.`)
      }
    } else if (lengths.length === 1) {
      notesList.push('Only one completed cycle length is available so far, so variation cannot yet be described.')
    } else {
      notesList.push('No completed cycles are available yet — log at least two period starts to describe cycle length.')
    }
    if (cycle.history.delayedCount > 0) {
      notesList.push(
        `${cycle.history.delayedCount} logged cycle${cycle.history.delayedCount === 1 ? ' was' : 's were'} longer than the ${cycle.avgCycleLength}-day average used for estimates.`,
      )
    }
    if (cycle.hasData && cycle.overdue && cycle.daysDelayed) {
      notesList.push(
        `The current cycle is on day ${cycle.cycleDay}, which is ${cycle.daysDelayed} day${cycle.daysDelayed === 1 ? '' : 's'} later than the estimate.`,
      )
    }
    if (cycle.hasData) {
      notesList.push(`Average period duration from logged periods: ${cycle.history.avgDuration ?? cycle.periodDuration} days.`)
    }
    return notesList
  }, [cycle])

  const saveNotes = () => {
    setDoctorNotes(notes.trim())
    setNotesSaved(true)
    window.setTimeout(() => setNotesSaved(false), 1800)
    toast.success('Notes saved', { description: 'Included in your printed or PDF report.' })
  }

  const submitQuestion = () => {
    const clean = question.trim()
    if (!clean) {
      toast.error('Type a question first.')
      return
    }
    addReportQuestion(clean)
    setQuestion('')
    toast.success('Question added')
  }

  const daysSinceLast = cycle.lastStart ? Math.round((Date.parse(`${today}T00:00:00`) - Date.parse(`${cycle.lastStart}T00:00:00`)) / 86400000) : null

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Health Report"
        title="Ready for your doctor."
        description="A clear summary of your cycle, symptoms, nutrition, lifestyle and medication notes — with your own questions. Export it as a PDF and bring it to your appointment."
      >
        <Button className="rounded-full" onClick={printReport}>
          <Printer data-icon="inline-start" />
          Export PDF
        </Button>
      </PageHeader>

      <SoftNote tone="lavender" icon={Info}>
        This report is a personal record you create from your own logs. It does not diagnose any condition, does not
        prescribe treatment and does not replace a clinician&apos;s assessment.
      </SoftNote>

      <section className="print-area rounded-[1.9rem] border border-border/70 bg-card p-5 sm:p-7" aria-label="Health report for your doctor">
        <div className="mb-6 hidden border-b border-border pb-4 print:block">
          <p className="display text-3xl">LunaCare — Doctor Visit Preparation</p>
          <p className="mt-1 text-sm">
            {profile.name} · Generated {formatMedium(today)} · Self-reported record, not a diagnosis
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Doctor visit preparation</p>
            <h2 className="display mt-1 text-3xl">Health summary for {profile.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Prepared {formatMedium(today)} · {cycle.hasData ? `Cycle day ${cycle.cycleDay}` : 'No cycle logged'} · Self-reported
            </p>
          </div>
          <Button variant="outline" size="sm" className="no-print w-fit rounded-full bg-card" onClick={printReport}>
            <Printer data-icon="inline-start" />
            Export PDF
          </Button>
        </div>

        <div className="mt-6 flex flex-col gap-5">
          {/* Need-to-know flags */}
          <div className="flex flex-wrap gap-2">
            {cycle.hasData && cycle.overdue && cycle.daysDelayed ? (
              <Chip tone="terracotta">
                Period {cycle.daysDelayed} day{cycle.daysDelayed === 1 ? '' : 's'} later than estimate
              </Chip>
            ) : null}
            {daysSinceLast !== null && daysSinceLast >= 90 ? (
              <Chip tone="terracotta">{daysSinceLast} days since last logged period</Chip>
            ) : null}
            {cycle.history.variability !== null && cycle.history.variability >= 8 ? (
              <Chip tone="lavender">Cycle length variation of {cycle.history.variability} days</Chip>
            ) : null}
            {week.symptomAvg !== null && week.symptomAvg >= 2.5 ? (
              <Chip tone="lavender">Symptom severity averaging {week.symptomAvg}/5 this week</Chip>
            ) : null}
            {week.avgSleepHrs !== null && week.avgSleepHrs < 6.5 ? (
              <Chip tone="neutral">Sleep averaging {week.avgSleepHrs}h this week</Chip>
            ) : null}
          </div>

          {/* Profile */}
          <ReportSection title="Personal profile">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {[
                { label: 'Name', value: profile.name || 'Not recorded' },
                { label: 'Age', value: profile.age > 0 ? `${profile.age} years` : 'Not recorded' },
                { label: 'Height', value: profile.heightCm > 0 ? `${profile.heightCm} cm` : 'Not recorded' },
                { label: 'Weight', value: profile.weightKg ? `${profile.weightKg} kg (optional field)` : 'Not recorded' },
                { label: 'Dietary preference', value: profile.dietaryPreference },
                { label: 'Health conditions', value: profile.conditions.join(', ') || 'Not recorded' },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{item.label}</dt>
                  <dd className="mt-0.5 text-sm font-medium">{item.value}</dd>
                </div>
              ))}
              <div className="col-span-2 sm:col-span-3">
                <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Personal goals</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {profile.goals.length > 0 ? (
                    profile.goals.map((goal) => (
                      <Chip key={goal} tone="sage">
                        {goal}
                      </Chip>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">Not recorded</span>
                  )}
                </dd>
              </div>
            </dl>
          </ReportSection>

          {/* Cycles */}
          <ReportSection
            title="Period & cycle history"
            subtitle="Self-reported dates. Cycle lengths are calculated between consecutive period starts."
          >
            {cycle.hasData ? (
              <>
                <div className="grid gap-x-6 sm:grid-cols-2">
                  <div className="divide-y divide-border/50">
                    <ReportRow label="Current cycle day" value={`Day ${cycle.cycleDay}`} note={cycle.phase ? `${PHASE_META[cycle.phase].label} (calendar estimate)` : undefined} />
                    <ReportRow label="Last period start" value={cycle.lastStart ? formatMedium(cycle.lastStart) : '—'} />
                    <ReportRow label="Estimated next period" value={cycle.nextExpected ? formatMedium(cycle.nextExpected) : '—'} />
                  </div>
                  <div className="divide-y divide-border/50">
                    <ReportRow label="Average cycle length (in use)" value={`${cycle.avgCycleLength} days`} />
                    <ReportRow label="Average period duration" value={`${cycle.history.avgDuration ?? cycle.periodDuration} days`} />
                    <ReportRow
                      label="Cycle length history"
                      value={
                        cycle.history.lengths.length > 0
                          ? `${cycle.history.average} days avg · ${cycle.history.shortest}–${cycle.history.longest} range`
                          : 'Not enough cycles'
                      }
                    />
                  </div>
                </div>

                {historyRows.length > 0 && (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[36rem] text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-[0.65rem] uppercase tracking-[0.1em] text-muted-foreground">
                          <th className="py-2 pr-3 font-medium">Start</th>
                          <th className="py-2 pr-3 font-medium">End</th>
                          <th className="py-2 pr-3 font-medium">Duration</th>
                          <th className="py-2 pr-3 font-medium">Cycle length</th>
                          <th className="py-2 pr-3 font-medium">Flow</th>
                          <th className="py-2 pr-3 font-medium">Cramps / pain</th>
                          <th className="py-2 font-medium">Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historyRows.map((row) => {
                          const period = data.periods.find((item) => item.id === row.id)
                          if (!period) return null
                          return (
                            <tr key={row.id} className="border-b border-border/50 align-top">
                              <td className="py-2 pr-3 font-medium">{formatMedium(row.startDate)}</td>
                              <td className="py-2 pr-3">{period.endDate ? formatMedium(period.endDate) : 'Ongoing'}</td>
                              <td className="py-2 pr-3">{row.duration} d</td>
                              <td className="py-2 pr-3">
                                {row.length !== undefined ? `${row.length} d` : '—'}
                                {row.delayedDays !== undefined && row.delayedDays > 0 ? ` (+${row.delayedDays}d)` : ''}
                              </td>
                              <td className="py-2 pr-3">{flowLabel(period.flow)}</td>
                              <td className="py-2 pr-3">{period.cramps}/5 · {period.pain}/10</td>
                              <td className="py-2 text-muted-foreground">{period.notes || '—'}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="mt-4 rounded-xl bg-beige/55 p-4">
                  <p className="text-sm font-medium">Cycle irregularity observations</p>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {irregularityNotes.map((note) => (
                      <li key={note} className="flex items-start gap-2 text-xs leading-relaxed text-foreground/80">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-plum" />
                        {note}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2.5 text-[0.7rem] leading-relaxed text-muted-foreground">
                    Observations from self-reported dates only. Irregular cycles can have many causes and need clinical
                    assessment. Phase and ovulation are calendar estimates and cannot be confirmed from dates alone.
                  </p>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No periods have been logged yet.</p>
            )}
          </ReportSection>

          {/* Symptoms */}
          <ReportSection
            title="Symptoms"
            subtitle="Last 30 days of self-rated symptoms on a 0–5 severity scale (averages include days rated 0)."
          >
            {symptomAvgs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No symptoms were logged in the last 30 days.</p>
            ) : (
              <div className="grid gap-x-6 sm:grid-cols-2">
                {symptomAvgs.map((item) => (
                  <ReportRow
                    key={item.key}
                    label={item.label}
                    value={`${item.avg}/5`}
                    note={`Rated on ${item.days} day${item.days === 1 ? '' : 's'}${item.avg >= 2.5 ? ' · most noticeable' : ''}`}
                  />
                ))}
              </div>
            )}
          </ReportSection>

          {/* Nutrition & lifestyle */}
          <div className="grid gap-5 lg:grid-cols-2">
            <ReportSection title="Nutrition" subtitle="Last 7 days of meal diary logs.">
              {week.mealsLoggedDays === 0 ? (
                <p className="text-sm text-muted-foreground">No meals were logged in the last 7 days.</p>
              ) : (
                <div className="divide-y divide-border/50">
                  <ReportRow label="Meals logged" value={`${week.mealsLoggedDays} of 7 days`} note={`${week.mealsCount} meals · average meal rating ${week.avgMealRating ?? '—'}/10`} />
                  <ReportRow label="Average food score" value={week.avgFoodScore !== null ? `${week.avgFoodScore}/100` : '—'} />
                  <ReportRow label="Average protein" value={week.avgProtein !== null ? `${week.avgProtein} g/day` : '—'} note={`Target ${profile.proteinTarget} g`} />
                  <ReportRow label="Average fibre" value={week.avgFibre !== null ? `${week.avgFibre} g/day` : '—'} note={`Target ${profile.fibreTarget} g`} />
                  <ReportRow label="Average hydration" value={week.avgWater !== null ? `${week.avgWater} ml/day` : 'Not logged'} note={`Goal ${profile.waterGoalMl} ml`} />
                  <ReportRow label="Average calories" value={week.avgCalories !== null ? `${week.avgCalories} kcal/day` : '—'} note="Gentle reference only — not a restriction target" />
                </div>
              )}
            </ReportSection>

            <ReportSection title="Lifestyle" subtitle="Last 7 days of lifestyle logs.">
              <div className="divide-y divide-border/50">
                <ReportRow label="Sleep" value={week.avgSleepHrs !== null ? `${week.avgSleepHrs} h/night` : 'Not logged'} note={week.avgSleepQuality !== null ? `Average quality ${week.avgSleepQuality}/5 · ${week.sleepDays} nights logged` : undefined} />
                <ReportRow label="Physical activity" value={`${week.activityMins} min`} note={`${week.activityDays} active day${week.activityDays === 1 ? '' : 's'}${week.avgSteps ? ` · avg ${week.avgSteps.toLocaleString('en-IN')} steps` : ''}`} />
                <ReportRow label="Stress" value={week.avgStress !== null ? `${week.avgStress}/5` : 'Not logged'} />
                <ReportRow label="Habit completion" value={week.habitConsistency !== null ? `${week.habitConsistency}%` : 'Not marked'} />
                <ReportRow label="Daily check-ins" value={`${week.checkInDays} of 7 days`} />
              </div>
            </ReportSection>
          </div>

          {/* Medications */}
          <ReportSection
            title="Medication & supplement history"
            subtitle="As recorded by the user. LunaCare does not prescribe or recommend medications or supplements."
          >
            {medSummary.length === 0 ? (
              <p className="text-sm text-muted-foreground">No medications or supplements recorded.</p>
            ) : (
              <div className="divide-y divide-border/50">
                {medSummary.map((item) => (
                  <ReportRow
                    key={`${item.name}-${item.dosage}`}
                    label={item.name}
                    value={`${item.dosage}`}
                    note={`Taken ${item.taken} time${item.taken === 1 ? '' : 's'} · skipped ${item.skipped} · last recorded ${formatMedium(item.latest)}`}
                  />
                ))}
              </div>
            )}
          </ReportSection>

          {/* Notes */}
          <ReportSection title="My notes for this appointment" subtitle="Anything you want to remember to mention.">
            <div className="no-print flex flex-col gap-2">
              <Label htmlFor="doctor-notes" className="sr-only">
                Notes for my doctor
              </Label>
              <Textarea
                id="doctor-notes"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="e.g. Fatigue has been more noticeable for 3 weeks. I started a new routine last month…"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">{notesSaved ? 'Saved and included in your report.' : 'Saved with your report.'}</span>
                <Button size="sm" variant="outline" className="rounded-full bg-card" onClick={saveNotes}>
                  <Check data-icon="inline-start" />
                  Save notes
                </Button>
              </div>
            </div>
            <p className="hidden whitespace-pre-line text-sm leading-relaxed text-foreground/80 print:block">
              {data.doctorNotes || 'No additional notes recorded.'}
            </p>
          </ReportSection>

          {/* Questions */}
          <ReportSection title="Questions for my doctor" subtitle="Bring these to your appointment — add your own below.">
            <ul className="flex flex-col gap-2">
              {data.reportQuestions.map((item) => (
                <li key={item} className="flex items-start justify-between gap-3 rounded-xl bg-beige/55 px-3.5 py-2.5">
                  <span className="text-sm leading-relaxed text-foreground/85">{item}</span>
                  <button
                    type="button"
                    aria-label={`Remove question: ${item}`}
                    onClick={() => removeReportQuestion(item)}
                    className="no-print mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="no-print mt-3 flex flex-col gap-2 sm:flex-row">
              <Label htmlFor="doctor-question" className="sr-only">
                Add a question for your doctor
              </Label>
              <Input
                id="doctor-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) submitQuestion()
                }}
                placeholder="Add your own question…"
                maxLength={180}
                className="flex-1 bg-card"
              />
              <Button variant="outline" className="rounded-full bg-card" onClick={submitQuestion}>
                <Plus data-icon="inline-start" />
                Add question
              </Button>
            </div>

            {journalQuestions.length > 0 && (
              <div className="mt-4 border-t border-border/60 pt-3">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">From your journal</p>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {journalQuestions.slice(0, 6).map((item, index) => (
                    <li key={`${item.date}-${index}`} className="text-sm leading-relaxed text-foreground/80">
                      <span className="text-xs text-muted-foreground">{formatMedium(item.date)} — </span>
                      {item.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </ReportSection>

          <p className="border-t border-border/60 pt-4 text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground/70">Disclaimer:</span> This report was generated by the user from
            self-reported data in LunaCare. It is a memory aid for a medical appointment and is not a diagnosis, medical
            opinion, prescription or substitute for professional care. PCOS cannot be cured through diet. Individualised
            medical follow-up is important.
          </p>
        </div>
      </section>

      <Card className="no-print rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
        <CardContent className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">Tips for your appointment</p>
          <p>
            Tap <span className="font-medium text-foreground">Export PDF</span> to save or print this report. It is laid
            out for A4 paper. You can also open it on your phone at the clinic — it is available offline once this page is
            open.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
