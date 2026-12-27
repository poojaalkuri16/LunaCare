'use client'

import { BookHeart, MessageCircleQuestion, Pencil, Save, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Chip, EmptyState } from '@/components/common'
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatMedium, todayKey } from '@/lib/date'
import { MOODS } from '@/lib/health'
import { useLuna } from '@/lib/store'
import type { DateKey, JournalEntry, MoodKey } from '@/lib/types'
import { cn } from '@/lib/utils'

const EMPTY_FORM = {
  feel: '',
  wentWell: '',
  hard: '',
  reflections: '',
  questions: '',
}

const FIELD_DEFS: { key: keyof typeof EMPTY_FORM; label: string; placeholder: string }[] = [
  { key: 'feel', label: 'How I feel', placeholder: 'Tired, calm, tender, hopeful…' },
  { key: 'wentWell', label: 'What went well', placeholder: 'A meal, a walk, a kind moment…' },
  { key: 'hard', label: 'What felt difficult', placeholder: 'Cravings, low energy, a stressful day…' },
  { key: 'reflections', label: 'Reflections', placeholder: 'Anything you are noticing…' },
  { key: 'questions', label: 'Questions for my doctor', placeholder: 'Worth asking at my next appointment…' },
]

export function JournalCard() {
  const { data, addJournal, updateJournal, deleteJournal } = useLuna()
  const today = todayKey()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [date, setDate] = useState<DateKey>(today)
  const [fields, setFields] = useState({ ...EMPTY_FORM })
  const [moodTags, setMoodTags] = useState<MoodKey[]>([])
  const [entryToDelete, setEntryToDelete] = useState<JournalEntry | null>(null)
  const formRef = useRef<HTMLDivElement>(null)

  const entries = [...data.journal].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)

  const reset = () => {
    setEditingId(null)
    setDate(todayKey())
    setFields({ ...EMPTY_FORM })
    setMoodTags([])
  }

  const startEdit = (entry: JournalEntry) => {
    setEditingId(entry.id)
    setDate(entry.date)
    setFields({
      feel: entry.feel,
      wentWell: entry.wentWell,
      hard: entry.hard,
      reflections: entry.reflections,
      questions: entry.questions,
    })
    setMoodTags(entry.moodTags ?? [])
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const toggleTag = (tag: MoodKey) => {
    setMoodTags((current) => (current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]))
  }

  const save = () => {
    const trimmed = Object.fromEntries(
      Object.entries(fields).map(([key, value]) => [key, value.trim()]),
    ) as typeof fields
    if (!Object.values(trimmed).some(Boolean) && moodTags.length === 0) {
      toast.error('Write a line or choose a mood tag first.')
      return
    }
    const safeDate = date > today ? today : date
    const payload = { date: safeDate, ...trimmed, moodTags }
    if (editingId) {
      updateJournal(editingId, payload)
      toast.success('Journal entry updated')
    } else {
      addJournal(payload)
      toast.success('Journal entry saved', { description: 'Only you can see it — it is saved to your private account.' })
    }
    reset()
  }

  const confirmDelete = () => {
    if (!entryToDelete) return
    deleteJournal(entryToDelete.id)
    if (editingId === entryToDelete.id) reset()
    toast.success('Journal entry removed')
    setEntryToDelete(null)
  }

  return (
    <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Personal wellness journal</p>
          <CardTitle className="display mt-1 text-2xl font-medium">A private page for your thoughts</CardTitle>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Write as much or as little as you like. Questions you note here also appear in your Health Report, ready for
            your doctor.
          </p>
        </div>
        <BookHeart className="size-5 shrink-0 text-plum" />
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div ref={formRef} className="flex flex-col gap-4 rounded-[1.5rem] bg-beige/45 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">{editingId ? 'Edit entry' : 'New entry'}</p>
            <div className="flex items-center gap-2">
              <Label htmlFor="journal-date" className="text-xs text-muted-foreground">
                Date
              </Label>
              <Input
                id="journal-date"
                type="date"
                max={today}
                value={date}
                onChange={(event) => setDate(event.target.value || today)}
                className="h-8 w-auto bg-card text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {FIELD_DEFS.map((field) => (
              <div key={field.key} className={cn('flex flex-col gap-1.5', field.key === 'feel' && 'sm:col-span-2')}>
                <Label htmlFor={`journal-${field.key}`} className="text-xs font-medium text-muted-foreground">
                  {field.label}
                </Label>
                <Textarea
                  id={`journal-${field.key}`}
                  rows={field.key === 'feel' ? 2 : 2}
                  value={fields[field.key]}
                  onChange={(event) => setFields((current) => ({ ...current, [field.key]: event.target.value }))}
                  placeholder={field.placeholder}
                  className="bg-card"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Mood tags</span>
            {MOODS.map((mood) => {
              const active = moodTags.includes(mood.key)
              return (
                <button
                  key={mood.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTag(mood.key)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs transition-colors',
                    active ? 'border-plum bg-plum text-primary-foreground' : 'border-border bg-card text-foreground/70 hover:bg-muted',
                  )}
                >
                  {mood.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" className="rounded-full" onClick={save}>
              <Save data-icon="inline-start" />
              {editingId ? 'Update entry' : 'Save entry'}
            </Button>
            {editingId && (
              <Button size="sm" variant="ghost" className="rounded-full" onClick={reset}>
                Cancel edit
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium">
            {entries.length > 0 ? `${entries.length} saved entr${entries.length === 1 ? 'y' : 'ies'}` : 'Saved entries'}
          </p>
          {entries.length === 0 ? (
            <EmptyState
              icon={BookHeart}
              title="Your journal is waiting"
              description="Write one line about today — how you feel, what helped, or a question for your doctor."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {entries.map((entry) => (
                <li key={entry.id} className="rounded-2xl border border-border/70 bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{formatMedium(entry.date)}</p>
                      {(entry.moodTags?.length ?? 0) > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {entry.moodTags.map((tag) => (
                            <Chip key={tag} tone="lavender">
                              {MOODS.find((mood) => mood.key === tag)?.label ?? tag}
                            </Chip>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit entry from ${formatMedium(entry.date)}`} onClick={() => startEdit(entry)}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete entry from ${formatMedium(entry.date)}`}
                        onClick={() => setEntryToDelete(entry)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-col gap-2.5">
                    {FIELD_DEFS.map((field) => {
                      const value = entry[field.key]
                      if (!value) return null
                      return (
                        <div key={field.key}>
                          <p className="flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                            {field.key === 'questions' && <MessageCircleQuestion className="size-3" />}
                            {field.label}
                          </p>
                          <p className="mt-0.5 whitespace-pre-line text-sm leading-relaxed text-foreground/80">{value}</p>
                        </div>
                      )
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>

      <AlertDialog open={Boolean(entryToDelete)} onOpenChange={(open) => !open && setEntryToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this journal entry?</AlertDialogTitle>
            <AlertDialogDescription>
              {entryToDelete
                ? `Your entry from ${formatMedium(entryToDelete.date)} will be removed for good. This can't be undone.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Delete entry
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
