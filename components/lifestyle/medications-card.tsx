'use client'

import { Check, Pill, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Chip, EmptyState, SoftNote } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatMedium, formatShort, todayKey } from '@/lib/date'
import { useLuna } from '@/lib/store'
import type { DateKey } from '@/lib/types'
import { cn } from '@/lib/utils'

export function MedicationsCard({ date }: { date: DateKey }) {
  const { data, addMedication, deleteMedication } = useLuna()
  const today = todayKey()
  const [name, setName] = useState('')
  const [dosage, setDosage] = useState('')
  const [time, setTime] = useState('09:00')
  const [status, setStatus] = useState<'taken' | 'skipped'>('taken')

  const records = [...data.medications]
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
    .slice(0, 12)

  const add = () => {
    if (!name.trim()) {
      toast.error('Add the name of the medication or supplement.')
      return
    }
    const payload = {
      date,
      name: name.trim().slice(0, 60),
      dosage: dosage.trim().slice(0, 80) || 'As prescribed',
      time: time || '09:00',
      status,
    }
    addMedication(payload)
    toast.success('Record added', { description: `${payload.name} · ${status === 'taken' ? 'Taken' : 'Skipped'}` })
    setName('')
    setDosage('')
  }

  return (
    <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Medication &amp; supplements</p>
          <CardTitle className="display mt-1 text-2xl font-medium">As prescribed, simply recorded</CardTitle>
        </div>
        <Pill className="size-5 shrink-0 text-plum" />
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="rounded-2xl border border-border/70 bg-beige/40 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="med-name" className="text-xs text-muted-foreground">
                Name
              </Label>
              <Input
                id="med-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Exactly as your clinician wrote it"
                maxLength={60}
                className="bg-card"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="med-dosage" className="text-xs text-muted-foreground">
                Dosage as prescribed
              </Label>
              <Input
                id="med-dosage"
                value={dosage}
                onChange={(event) => setDosage(event.target.value)}
                placeholder="e.g. 1 tablet after breakfast"
                maxLength={80}
                className="bg-card"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="med-time" className="text-xs text-muted-foreground">
                Time
              </Label>
              <Input id="med-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} className="bg-card" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5" role="group" aria-label="Taken or skipped">
              {(
                [
                  { value: 'taken', label: 'Taken', icon: Check },
                  { value: 'skipped', label: 'Skipped', icon: X },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={status === option.value}
                  onClick={() => setStatus(option.value)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                    status === option.value
                      ? option.value === 'taken'
                        ? 'border-sage bg-sage text-white'
                        : 'border-terracotta bg-terracotta text-white'
                      : 'border-border bg-card text-foreground/75 hover:bg-muted',
                  )}
                >
                  <option.icon className="size-3.5" />
                  {option.label}
                </button>
              ))}
            </div>
            <Button size="sm" className="rounded-full" onClick={add}>
              <Plus data-icon="inline-start" />
              Add record for {date === today ? 'today' : formatShort(date)}
            </Button>
          </div>
        </div>

        {records.length === 0 ? (
          <EmptyState
            icon={Pill}
            title="No medication records yet"
            description="If your doctor has recommended a medication or supplement, you can note it here to keep track of doses."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {records.map((record) => (
              <li key={record.id} className="flex items-center justify-between gap-3 rounded-2xl bg-beige/45 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{record.name}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {record.dosage} · {record.time} · {record.date === today ? 'Today' : formatMedium(record.date)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Chip tone={record.status === 'taken' ? 'sage' : 'terracotta'}>{record.status === 'taken' ? 'Taken' : 'Skipped'}</Chip>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete record for ${record.name}`}
                    onClick={() => deleteMedication(record.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <SoftNote tone="lavender" icon={Pill}>
          LunaCare never prescribes medication or supplements. Record only what your clinician has recommended, exactly
          as prescribed, and check with them before changing anything.
        </SoftNote>
      </CardContent>
    </Card>
  )
}
