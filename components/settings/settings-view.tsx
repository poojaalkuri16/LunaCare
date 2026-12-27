'use client'

import { Bell, Check, Database, Download, Eye, Info, Lock, LogOut, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader, SoftNote } from '@/components/common'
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { authClient } from '@/lib/auth-client'
import { createEmptyDataFor } from '@/lib/data'
import { todayKey } from '@/lib/date'
import { downloadTextFile } from '@/lib/export'
import { SAFETY_REMINDERS } from '@/lib/health'
import { signOutAfterFlush } from '@/lib/sign-out'
import { useLuna } from '@/lib/store'
import type { Profile } from '@/lib/types'
import { InvitationManager } from './invitation-manager'

const DIET_OPTIONS = ['Non-vegetarian', 'Vegetarian', 'Vegan', 'Eggetarian']

interface ProfileForm {
  name: string
  age: string
  heightCm: string
  weightKg: string
  dietaryPreference: string
  conditions: string
  goals: string
  avgCycleLength: string
  periodDuration: string
  waterGoalMl: string
  proteinTarget: string
  fibreTarget: string
  calorieTarget: string
  sleepTargetHrs: string
  activityTargetMins: string
  stepTarget: string
}

function toForm(profile: Profile): ProfileForm {
  return {
    name: profile.name,
    age: profile.age > 0 ? String(profile.age) : '',
    heightCm: profile.heightCm > 0 ? String(profile.heightCm) : '',
    weightKg: profile.weightKg ? String(profile.weightKg) : '',
    dietaryPreference: profile.dietaryPreference,
    conditions: profile.conditions.join(', '),
    goals: profile.goals.join(', '),
    avgCycleLength: String(profile.avgCycleLength),
    periodDuration: String(profile.periodDuration),
    waterGoalMl: String(profile.waterGoalMl),
    proteinTarget: String(profile.proteinTarget),
    fibreTarget: String(profile.fibreTarget),
    calorieTarget: profile.calorieTarget > 0 ? String(profile.calorieTarget) : '',
    sleepTargetHrs: String(profile.sleepTargetHrs),
    activityTargetMins: String(profile.activityTargetMins),
    stepTarget: String(profile.stepTarget),
  }
}

function SwitchRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={(value) => onCheckedChange(Boolean(value))} />
    </div>
  )
}

export function SettingsView() {
  const {
    data,
    account,
    flushSave,
    updateProfile,
    updateSettings,
    exportData,
    removeSampleData,
    loadSampleData,
    resetAllData,
  } = useLuna()
  const router = useRouter()
  const today = todayKey()
  const [form, setForm] = useState<ProfileForm>(() => toForm(data.profile))
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)
  const [deleteAccountEmail, setDeleteAccountEmail] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      const outcome = await signOutAfterFlush(flushSave, () => authClient.signOut(), () => {
        router.replace('/sign-in')
        router.refresh()
      })
      if (outcome === 'sign-out-failed') toast.error('LunaCare could not close your session. Please try again.')
    } catch {
      toast.error('LunaCare could not close your session. Please try again.')
    } finally {
      setSigningOut(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (deletingAccount || deleteAccountEmail.trim().toLowerCase() !== account.email.toLowerCase()) return
    setDeletingAccount(true)
    try {
      await flushSave()
      const response = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: deleteAccountEmail }),
      })
      const result = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) {
        toast.error(result?.error ?? 'Your account could not be deleted right now.')
        return
      }
      toast.success('Account deleted')
      setDeleteAccountOpen(false)
      router.replace('/sign-in')
      router.refresh()
    } catch {
      toast.error('Your account could not be deleted right now. Please try again.')
    } finally {
      setDeletingAccount(false)
    }
  }

  const set = (key: keyof ProfileForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }))
    if (error) setError(null)
  }

  const logsCount = Object.keys(data.logs).length
  const hasAnyData =
    data.periods.length > 0 || data.meals.length > 0 || data.journal.length > 0 || logsCount > 0 || data.medications.length > 0

  const saveProfile = () => {
    const name = form.name.trim()
    const age = form.age.trim() === '' ? 0 : Number(form.age)
    const heightCm = form.heightCm.trim() === '' ? 0 : Number(form.heightCm)
    const weightKg = form.weightKg.trim() === '' ? undefined : Number(form.weightKg)
    const avgCycleLength = Number(form.avgCycleLength)
    const periodDuration = Number(form.periodDuration)
    const waterGoalMl = Number(form.waterGoalMl)
    const proteinTarget = Number(form.proteinTarget)
    const fibreTarget = Number(form.fibreTarget)
    const calorieTarget = form.calorieTarget.trim() === '' ? 0 : Number(form.calorieTarget)
    const sleepTargetHrs = Number(form.sleepTargetHrs)
    const activityTargetMins = Number(form.activityTargetMins)
    const stepTarget = Number(form.stepTarget)

    if (!name) return fail('Please add a name — it is only used for your greeting.')
    if (age !== 0 && (!Number.isFinite(age) || age < 10 || age > 100)) return fail('If entered, age should be between 10 and 100.')
    if (heightCm !== 0 && (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 230)) return fail('If entered, height should be between 100 and 230 cm.')
    if (weightKg !== undefined && (!Number.isFinite(weightKg) || weightKg < 25 || weightKg > 300)) {
      return fail('Weight is optional — if entered, keep it between 25 and 300 kg.')
    }
    if (!Number.isFinite(avgCycleLength) || avgCycleLength < 20 || avgCycleLength > 90) return fail('Average cycle length should be between 20 and 90 days.')
    if (!Number.isFinite(periodDuration) || periodDuration < 1 || periodDuration > 14) return fail('Period duration should be between 1 and 14 days.')
    if (!Number.isFinite(waterGoalMl) || waterGoalMl < 500 || waterGoalMl > 8000) return fail('Water goal should be between 500 and 8000 ml.')
    if (!Number.isFinite(proteinTarget) || proteinTarget < 20 || proteinTarget > 200) return fail('Protein target should be between 20 and 200 g.')
    if (!Number.isFinite(fibreTarget) || fibreTarget < 10 || fibreTarget > 80) return fail('Fibre target should be between 10 and 80 g.')
    if (calorieTarget !== 0 && (!Number.isFinite(calorieTarget) || calorieTarget < 1000 || calorieTarget > 5000)) return fail('If entered, the calorie reference should be between 1000 and 5000 kcal.')
    if (!Number.isFinite(sleepTargetHrs) || sleepTargetHrs < 4 || sleepTargetHrs > 12) return fail('Sleep target should be between 4 and 12 hours.')
    if (!Number.isFinite(activityTargetMins) || activityTargetMins < 5 || activityTargetMins > 240) return fail('Activity target should be between 5 and 240 minutes.')
    if (!Number.isFinite(stepTarget) || stepTarget < 500 || stepTarget > 50000) return fail('Step target should be between 500 and 50,000.')

    updateProfile({
      name,
      age: age ? Math.round(age) : 0,
      heightCm: heightCm ? Math.round(heightCm) : 0,
      weightKg: weightKg === undefined ? undefined : Math.round(weightKg * 10) / 10,
      dietaryPreference: form.dietaryPreference,
      conditions: form.conditions
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      goals: form.goals
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      avgCycleLength: Math.round(avgCycleLength),
      periodDuration: Math.round(periodDuration),
      waterGoalMl: Math.round(waterGoalMl),
      proteinTarget: Math.round(proteinTarget),
      fibreTarget: Math.round(fibreTarget),
      calorieTarget: calorieTarget ? Math.round(calorieTarget) : 0,
      sleepTargetHrs: Math.round(sleepTargetHrs * 10) / 10,
      activityTargetMins: Math.round(activityTargetMins),
      stepTarget: Math.round(stepTarget),
    })
    setError(null)
    toast.success('Profile saved', { description: 'Your targets and preferences are updated across LunaCare.' })
  }

  const fail = (message: string) => {
    setError(message)
    toast.error(message)
  }

  const handleExport = () => {
    downloadTextFile(`lunacare-backup-${today}.json`, exportData())
    toast.success('Backup exported', { description: 'Keep the JSON file somewhere safe. It contains all your LunaCare data.' })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Profile & Settings"
        title="Make LunaCare yours."
        description="Your profile, gentle targets, reminders, privacy and data — all editable, all synced privately to your LunaCare account."
      />

      {/* Account */}
      <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-blush text-base font-semibold text-plum">
              {(data.profile.name || account.name || 'L').slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Signed in</p>
              <p className="truncate text-sm font-medium">{account.email}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Your records follow this account to every device you sign in on.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="destructive"
              className="w-fit rounded-full"
              onClick={() => {
                setDeleteAccountEmail('')
                setDeleteAccountOpen(true)
              }}
            >
              <Trash2 data-icon="inline-start" />
              Delete account
            </Button>
            <Button
              variant="outline"
              className="w-fit rounded-full bg-card"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              <LogOut data-icon="inline-start" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <InvitationManager />

      {/* Profile */}
      <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
        <CardHeader>
          <p className="eyebrow">Profile</p>
          <CardTitle className="display text-2xl font-medium">About you</CardTitle>
          <CardDescription>
            These details personalise greetings, scores and suggestions. Only what you choose to enter is stored.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profile-name">Name</Label>
              <Input id="profile-name" value={form.name} onChange={(event) => set('name', event.target.value)} maxLength={40} className="bg-card" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profile-age">Age in years (optional)</Label>
              <Input id="profile-age" type="number" min={10} max={100} value={form.age} onChange={(event) => set('age', event.target.value)} className="bg-card" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profile-height">Height in cm (optional)</Label>
              <Input id="profile-height" type="number" min={100} max={230} value={form.heightCm} onChange={(event) => set('heightCm', event.target.value)} className="bg-card" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profile-weight">
                Weight (kg) <span className="font-normal text-muted-foreground">· optional</span>
              </Label>
              <Input id="profile-weight" type="number" min={25} max={300} step="0.1" value={form.weightKg} onChange={(event) => set('weightKg', event.target.value)} placeholder="Only if you wish" className="bg-card" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profile-diet">Dietary preference</Label>
              <Select value={form.dietaryPreference} onValueChange={(value) => set('dietaryPreference', String(value))}>
                <SelectTrigger id="profile-diet" className="w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {DIET_OPTIONS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profile-conditions">Health conditions</Label>
              <Input id="profile-conditions" value={form.conditions} onChange={(event) => set('conditions', event.target.value)} placeholder="PCOS" className="bg-card" />
              <span className="text-xs text-muted-foreground">Separate with commas.</span>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="profile-goals">Personal goals</Label>
              <Input id="profile-goals" value={form.goals} onChange={(event) => set('goals', event.target.value)} placeholder="Understand my cycle, more protein & fibre, gentle movement" className="bg-card" />
              <span className="text-xs text-muted-foreground">Separate with commas. These appear in your Health Report.</span>
            </div>
          </div>

          <div className="h-px bg-border/70" />

          <div>
            <h3 className="display text-xl">Cycle &amp; hydration</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-cycle">Average cycle length (days)</Label>
                <Input id="profile-cycle" type="number" min={20} max={90} value={form.avgCycleLength} onChange={(event) => set('avgCycleLength', event.target.value)} className="bg-card" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-period">Period duration (days)</Label>
                <Input id="profile-period" type="number" min={1} max={14} value={form.periodDuration} onChange={(event) => set('periodDuration', event.target.value)} className="bg-card" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-water">Daily water goal (ml)</Label>
                <Input id="profile-water" type="number" min={500} max={8000} step={50} value={form.waterGoalMl} onChange={(event) => set('waterGoalMl', event.target.value)} className="bg-card" />
              </div>
            </div>
          </div>

          <div>
            <h3 className="display text-xl">Gentle nutrition targets</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              These are editable starting references, not personalised medical prescriptions. Leave the calorie reference blank unless a qualified clinician has helped you set one. No target should be used to restrict meals.
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-protein">Protein target (g)</Label>
                <Input id="profile-protein" type="number" min={20} max={200} value={form.proteinTarget} onChange={(event) => set('proteinTarget', event.target.value)} className="bg-card" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-fibre">Fibre target (g)</Label>
                <Input id="profile-fibre" type="number" min={10} max={80} value={form.fibreTarget} onChange={(event) => set('fibreTarget', event.target.value)} className="bg-card" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-calories">Calorie reference (optional)</Label>
                <Input id="profile-calories" type="number" min={1000} max={5000} step={50} value={form.calorieTarget} onChange={(event) => set('calorieTarget', event.target.value)} className="bg-card" />
              </div>
            </div>
          </div>

          <div>
            <h3 className="display text-xl">Sleep &amp; movement</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-sleep">Sleep target (hours)</Label>
                <Input id="profile-sleep" type="number" min={4} max={12} step="0.5" value={form.sleepTargetHrs} onChange={(event) => set('sleepTargetHrs', event.target.value)} className="bg-card" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-activity">Activity target (minutes)</Label>
                <Input id="profile-activity" type="number" min={5} max={240} step={5} value={form.activityTargetMins} onChange={(event) => set('activityTargetMins', event.target.value)} className="bg-card" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-steps">Step target</Label>
                <Input id="profile-steps" type="number" min={500} max={50000} step={500} value={form.stepTarget} onChange={(event) => set('stepTarget', event.target.value)} className="bg-card" />
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-terracotta-soft px-3.5 py-2.5 text-sm text-terracotta-deep">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">Changes apply across LunaCare as soon as you save.</p>
            <Button className="rounded-full" onClick={saveProfile}>
              <Check data-icon="inline-start" />
              Save profile &amp; targets
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Notifications */}
        <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader>
            <p className="eyebrow">Notifications</p>
            <CardTitle className="display flex items-center gap-2 text-2xl font-medium">
              <Bell className="size-5 text-plum" /> Gentle reminders
            </CardTitle>
            <CardDescription>
              Saved as your preferences. LunaCare does not send push notifications, emails or texts yet — these simply
              shape the gentle nudges you see inside your space.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 py-0">
            <SwitchRow
              id="notify-checkin"
              label="Daily check-in reminder"
              description="A nudge to notice how you feel and log a little."
              checked={data.settings.notifications.dailyCheckIn}
              onCheckedChange={(checked) => updateSettings({ notifications: { dailyCheckIn: checked } })}
            />
            <SwitchRow
              id="notify-period"
              label="Period reminder"
              description="A heads-up when your next period is estimated or running late."
              checked={data.settings.notifications.periodReminder}
              onCheckedChange={(checked) => updateSettings({ notifications: { periodReminder: checked } })}
            />
            <SwitchRow
              id="notify-weekly"
              label="Weekly report"
              description="A weekly invitation to read your seven-day reflection."
              checked={data.settings.notifications.weeklyReport}
              onCheckedChange={(checked) => updateSettings({ notifications: { weeklyReport: checked } })}
            />
          </CardContent>
        </Card>

        {/* Privacy */}
        <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
          <CardHeader>
            <p className="eyebrow">Privacy</p>
            <CardTitle className="display flex items-center gap-2 text-2xl font-medium">
              <Eye className="size-5 text-plum" /> What your dashboard shows
            </CardTitle>
            <CardDescription>Small controls for privacy and comfort on your home screen.</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 py-0">
            <SwitchRow
              id="privacy-garden"
              label="Show my wellness garden"
              description="A gentle animated plant that grows with your care — never tied to weight or symptoms."
              checked={data.settings.privacy.showGarden}
              onCheckedChange={(checked) => updateSettings({ privacy: { showGarden: checked } })}
            />
            <SwitchRow
              id="privacy-affirmation"
              label="Show the daily affirmation"
              description="A different kind reminder on the dashboard each day."
              checked={data.settings.privacy.showAffirmation}
              onCheckedChange={(checked) => updateSettings({ privacy: { showAffirmation: checked } })}
            />
            <SwitchRow
              id="privacy-blur"
              label="Blur scores until hovered"
              description="Keeps your wellness and cycle numbers softly blurred if someone is nearby."
              checked={data.settings.privacy.blurScores}
              onCheckedChange={(checked) => updateSettings({ privacy: { blurScores: checked } })}
            />
          </CardContent>
        </Card>
      </div>

      {/* Data & storage */}
      <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
        <CardHeader>
          <p className="eyebrow">Data &amp; storage</p>
          <CardTitle className="display flex items-center gap-2 text-2xl font-medium">
            <Database className="size-5 text-plum" /> Your records stay with you
          </CardTitle>
          <CardDescription>
            {hasAnyData
              ? `${data.periods.length} period record${data.periods.length === 1 ? '' : 's'} · ${data.meals.length} meal${data.meals.length === 1 ? '' : 's'} · ${data.journal.length} journal entr${data.journal.length === 1 ? 'y' : 'ies'} · ${logsCount} daily log${logsCount === 1 ? '' : 's'}`
              : 'No records yet — your space is a fresh page.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <SoftNote tone="lavender" icon={Lock} title="How LunaCare stores your health data">
            Everything you log is saved to your LunaCare account in a private, access-controlled database and sent over
            an encrypted connection. Only you can open your records after signing in, and they follow you to any device
            you sign in on. There are no ads and no health-data analytics. Export a backup whenever you like, or delete
            everything below to clear it from the server.
          </SoftNote>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border/70 p-4">
              <div>
                <p className="text-sm font-medium">Backup</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Download everything — periods, meals, logs, journal and settings — as a single JSON file.
                </p>
              </div>
              <Button variant="outline" className="w-fit rounded-full bg-card" onClick={handleExport}>
                <Download data-icon="inline-start" />
                Export JSON backup
              </Button>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border/70 p-4">
              <div>
                <p className="text-sm font-medium">Sample data</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {data.sampleLoaded
                    ? 'Clearly labelled demo records are loaded so you can explore every screen.'
                    : 'Load a set of clearly labelled demo records to explore LunaCare.'}
                </p>
              </div>
              {data.sampleLoaded ? (
                <Button
                  variant="outline"
                  className="w-fit rounded-full bg-card"
                  onClick={() => {
                    removeSampleData()
                  }}
                >
                  <RefreshCw data-icon="inline-start" />
                  Remove sample data
                </Button>
              ) : (
                <Button
                  variant="outline"
                  className="w-fit rounded-full bg-card"
                  onClick={() => {
                    loadSampleData()
                  }}
                >
                  <RefreshCw data-icon="inline-start" />
                  Load sample data
                </Button>
              )}
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-terracotta/30 bg-terracotta-soft/35 p-4">
              <div>
                <p className="text-sm font-medium text-terracotta-deep">Delete everything</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Remove all records from your account and start fresh. Your profile and habits return to defaults.
                </p>
              </div>
              <Button variant="destructive" className="w-fit rounded-full" onClick={() => setDeleteOpen(true)}>
                <Trash2 data-icon="inline-start" />
                Delete all data
              </Button>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Your records are tied to your account, so they are waiting for you wherever you sign in. LunaCare never sells
            or shares them, and no third-party analytics touch your health data.
          </p>
        </CardContent>
      </Card>

      {/* About */}
      <Card className="rounded-[1.9rem] border border-sage/25 bg-sage-soft/40 ring-0 [--card-spacing:1.25rem]">
        <CardHeader>
          <p className="eyebrow">About LunaCare</p>
          <CardTitle className="display flex items-center gap-2 text-2xl font-medium">
            <ShieldCheck className="size-5 text-sage-deep" /> A gentle companion, not a doctor
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ul className="grid gap-2 sm:grid-cols-2">
            {SAFETY_REMINDERS.map((reminder) => (
              <li key={reminder} className="flex items-start gap-2 text-xs leading-relaxed text-foreground/80">
                <Check className="mt-0.5 size-3.5 shrink-0 text-sage-deep" />
                {reminder}
              </li>
            ))}
          </ul>
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            LunaCare helps you understand your body without making you feel like your body is a problem to fix. It does
            not diagnose or treat any condition.
          </p>
        </CardContent>
      </Card>

      <AlertDialog
        open={deleteAccountOpen}
        onOpenChange={(open) => {
          if (!deletingAccount) setDeleteAccountOpen(open)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your LunaCare account?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes your sign-in, profile, meals, cycle records, journal entries and all other LunaCare
              data. You will be signed out, and this cannot be undone. Type your account email to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="delete-account-email">Account email</Label>
            <Input
              id="delete-account-email"
              type="email"
              autoComplete="email"
              value={deleteAccountEmail}
              onChange={(event) => setDeleteAccountEmail(event.target.value)}
              aria-invalid={Boolean(deleteAccountEmail) && deleteAccountEmail.trim().toLowerCase() !== account.email.toLowerCase()}
              className="bg-card"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingAccount}>Keep my account</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={
                deletingAccount || deleteAccountEmail.trim().toLowerCase() !== account.email.toLowerCase()
              }
              onClick={handleDeleteAccount}
            >
              {deletingAccount ? 'Deleting account…' : 'Delete account permanently'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all your LunaCare data?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes every period record, meal, daily log, journal entry, saved affirmation, medication record and
              custom habit from your account on every device. Your profile returns to defaults. This cannot be undone —
              export a backup first if you might want your records later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my data</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                resetAllData()
                setForm(toForm(createEmptyDataFor(account.name).profile))
                setDeleteOpen(false)
              }}
            >
              Delete everything
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
