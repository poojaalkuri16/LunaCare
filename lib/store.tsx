'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { todayKey } from './date'
import { appendCustomFood, createEmptyDataFor, updateCustomFoodInData } from './data'
import type { FoodItem } from './foods'
import { buildSampleBundle, stripSampleData } from './sample'
import { createWellnessPersistence } from './wellness-persistence'
import type {
  DailyLog,
  DateKey,
  HabitDef,
  JournalEntry,
  LunaData,
  Meal,
  MedicationLog,
  PeriodRecord,
  Profile,
  Settings,
} from './types'
import { emptyLog } from './types'

export interface AccountInfo {
  name: string
  email: string
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

interface LunaContextValue {
  data: LunaData
  account: AccountInfo
  flushSave: () => Promise<void>
  updateProfile: (patch: Partial<Profile>) => void
  addMeal: (input: Omit<Meal, 'id' | 'createdAt'>) => Meal
  addCustomFood: (input: Omit<FoodItem, 'id' | 'estimate'>) => FoodItem
  updateCustomFood: (id: string, input: Omit<FoodItem, 'id' | 'estimate'>) => boolean
  updateMeal: (id: string, patch: Partial<Meal>) => void
  deleteMeal: (id: string) => void
  addPeriod: (input: Omit<PeriodRecord, 'id'>) => void
  updatePeriod: (id: string, patch: Partial<PeriodRecord>) => void
  deletePeriod: (id: string) => void
  patchLog: (date: DateKey, updater: (log: DailyLog) => DailyLog) => void
  saveLogPatch: (date: DateKey, patch: Partial<DailyLog>) => void
  addWater: (date: DateKey, ml: number) => void
  toggleHabit: (date: DateKey, habitId: string) => void
  addHabit: (name: string, weeklyGoal: number) => void
  deleteHabit: (id: string) => void
  addJournal: (input: Omit<JournalEntry, 'id' | 'createdAt'>) => void
  updateJournal: (id: string, patch: Partial<JournalEntry>) => void
  deleteJournal: (id: string) => void
  toggleAffirmation: (text: string) => void
  toggleFavoriteFood: (id: string) => void
  addMedication: (input: Omit<MedicationLog, 'id'>) => void
  deleteMedication: (id: string) => void
  addReportQuestion: (text: string) => void
  removeReportQuestion: (text: string) => void
  setDoctorNotes: (text: string) => void
  updateSettings: (patch: { notifications?: Partial<Settings['notifications']>; privacy?: Partial<Settings['privacy']> }) => void
  markReportRead: (weekKey: string) => void
  removeSampleData: () => void
  loadSampleData: () => void
  resetAllData: () => void
  exportData: () => string
  celebrate: (key: string, message: string, description?: string) => void
}

const LunaContext = createContext<LunaContextValue | null>(null)

export function LunaProvider({
  children,
  initialData,
  account,
}: {
  children: React.ReactNode
  initialData: LunaData
  account: AccountInfo
}) {
  const [data, setData] = useState<LunaData>(initialData)
  const dataRef = useRef<LunaData>(initialData)
  const accountRef = useRef<AccountInfo>(account)
  accountRef.current = account
  const saveTimer = useRef<number | null>(null)
  const saveErrorShown = useRef(false)

  const persistence = useMemo(
    () =>
      createWellnessPersistence<LunaData>(
        async (snapshot) => {
          const response = await fetch('/api/wellness', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: snapshot }),
          })
          if (response.status === 401) throw new Error('The session could not save your records.')
          if (!response.ok) throw new Error(`Save failed with status ${response.status}`)
        },
        (error, retry) => {
          console.error('[LunaCare] Wellness save failed:', error)
          if (saveErrorShown.current) return
          saveErrorShown.current = true
          toast.error('Your latest changes could not be saved', {
            description: 'Your edits are still on screen. Retry saving before signing out.',
            action: {
              label: 'Retry',
              onClick: () => {
                saveErrorShown.current = false
                if (saveTimer.current !== null) {
                  window.clearTimeout(saveTimer.current)
                  saveTimer.current = null
                }
                void retry(dataRef.current)
                  .then(() => toast.success('Your changes are saved.'))
                  .catch(() => undefined)
              },
            },
          })
        },
        () => {
          saveErrorShown.current = false
        },
      ),
    [],
  )

  const persist = useCallback((snapshot: LunaData) => {
    return persistence.persist(snapshot)
  }, [persistence])

  const scheduleSave = useCallback(() => {
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null
      void persist(dataRef.current).catch(() => undefined)
    }, 600)
  }, [persist])

  const flushSave = useCallback(async () => {
    saveErrorShown.current = false
    while (true) {
      const timer = saveTimer.current
      const hasPendingSave = timer !== null
      if (timer !== null) {
        window.clearTimeout(timer)
        saveTimer.current = null
      }
      await persistence.flush(dataRef.current, hasPendingSave)
      if (saveTimer.current === null) return
    }
  }, [persistence])

  useEffect(() => {
    const flushPending = () => {
      if (saveTimer.current !== null) {
        window.clearTimeout(saveTimer.current)
        saveTimer.current = null
        void persist(dataRef.current).catch(() => undefined)
      }
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushPending()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flushPending)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flushPending)
      if (saveTimer.current !== null) {
        window.clearTimeout(saveTimer.current)
        saveTimer.current = null
      }
    }
  }, [persist])

  const apply = useCallback(
    (updater: (current: LunaData) => LunaData) => {
      const next = updater(dataRef.current)
      if (next === dataRef.current) return
      dataRef.current = next
      setData(next)
      scheduleSave()
    },
    [scheduleSave],
  )

  const patchLog = useCallback(
    (date: DateKey, updater: (log: DailyLog) => DailyLog) => {
      apply((d) => {
        const existing = d.logs[date] ?? emptyLog(date)
        const safe: DailyLog = {
          ...existing,
          symptoms: { ...existing.symptoms },
          habits: { ...existing.habits },
          activities: [...existing.activities],
        }
        const updated = updater(safe)
        return { ...d, logs: { ...d.logs, [date]: { ...updated, date } } }
      })
    },
    [apply],
  )

  const celebrate = useCallback(
    (key: string, message: string, description?: string) => {
      const current = dataRef.current
      if (!current || current.celebrated.includes(key)) return
      apply((d) => ({ ...d, celebrated: [...d.celebrated, key] }))
      toast.success(message, { description })
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('luna:celebrate', { detail: { key } }))
      }
    },
    [apply],
  )

  const value = useMemo<LunaContextValue>(() => {
    return {
      data,
      account,
      flushSave,
      celebrate,
      updateProfile: (patch) => apply((d) => ({ ...d, profile: { ...d.profile, ...patch } })),
      addMeal: (input) => {
        const meal: Meal = { ...input, id: makeId('meal'), createdAt: Date.now() }
        apply((d) => ({ ...d, meals: [...d.meals, meal] }))
        return meal
      },
      addCustomFood: (input) => {
        const food: FoodItem = { ...input, id: makeId('custom-food'), estimate: true }
        apply((d) => appendCustomFood(d, food))
        return food
      },
      updateCustomFood: (id, input) => {
        let updated = false
        apply((d) => {
          const next = updateCustomFoodInData(d, id, input)
          updated = next !== d
          return next
        })
        return updated
      },
      updateMeal: (id, patch) =>
        apply((d) => ({ ...d, meals: d.meals.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
      deleteMeal: (id) => apply((d) => ({ ...d, meals: d.meals.filter((m) => m.id !== id) })),
      addPeriod: (input) => {
        const record = { ...input, id: makeId('period') }
        apply((d) => ({ ...d, periods: [...d.periods, record] }))
        celebrate(`period-${record.id}`, 'New cycle start saved', 'Your predictions and cycle history are updated.')
      },
      updatePeriod: (id, patch) =>
        apply((d) => ({ ...d, periods: d.periods.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      deletePeriod: (id) => apply((d) => ({ ...d, periods: d.periods.filter((p) => p.id !== id) })),
      patchLog,
      saveLogPatch: (date, patch) => patchLog(date, (log) => ({ ...log, ...patch })),
      addWater: (date, ml) => {
        const before = dataRef.current.logs[date]?.waterMl ?? 0
        patchLog(date, (log) => ({ ...log, waterMl: Math.max(0, log.waterMl + ml) }))
        const goal = dataRef.current.profile.waterGoalMl ?? 2500
        if (ml > 0 && before < goal && before + ml >= goal) {
          celebrate(`water-goal-${date}`, 'Hydration goal reached', 'Your garden leaves are opening.')
        }
      },
      toggleHabit: (date, habitId) => {
        const wasDone = Boolean(dataRef.current.logs[date]?.habits?.[habitId])
        patchLog(date, (log) => ({ ...log, habits: { ...log.habits, [habitId]: !wasDone } }))
        if (!wasDone) {
          const d = dataRef.current
          const log = d.logs[date]
          const done = d.habits.every((h) => log?.habits?.[h.id])
          if (done) celebrate(`habits-complete-${date}`, 'Every gentle habit marked today', 'Your garden is flourishing — enjoy the moment.')
        }
      },
      addHabit: (name, weeklyGoal) => {
        const clean = name.trim()
        if (!clean) return
        const habit: HabitDef = {
          id: makeId('habit'),
          name: clean.slice(0, 60),
          weeklyGoal: Math.min(7, Math.max(1, Math.round(weeklyGoal) || 5)),
          custom: true,
        }
        apply((d) => ({ ...d, habits: [...d.habits, habit] }))
      },
      deleteHabit: (id) => apply((d) => ({ ...d, habits: d.habits.filter((h) => h.id !== id) })),
      addJournal: (input) =>
        apply((d) => ({
          ...d,
          journal: [{ ...input, id: makeId('journal'), createdAt: Date.now() }, ...d.journal],
        })),
      updateJournal: (id, patch) =>
        apply((d) => ({ ...d, journal: d.journal.map((j) => (j.id === id ? { ...j, ...patch } : j)) })),
      deleteJournal: (id) => apply((d) => ({ ...d, journal: d.journal.filter((j) => j.id !== id) })),
      toggleAffirmation: (text) =>
        apply((d) => ({
          ...d,
          savedAffirmations: d.savedAffirmations.includes(text)
            ? d.savedAffirmations.filter((a) => a !== text)
            : [...d.savedAffirmations, text],
        })),
      toggleFavoriteFood: (id) =>
        apply((d) => ({
          ...d,
          favoriteFoods: d.favoriteFoods.includes(id)
            ? d.favoriteFoods.filter((f) => f !== id)
            : [...d.favoriteFoods, id],
        })),
      addMedication: (input) =>
        apply((d) => ({ ...d, medications: [...d.medications, { ...input, id: makeId('med') }] })),
      deleteMedication: (id) => apply((d) => ({ ...d, medications: d.medications.filter((m) => m.id !== id) })),
      addReportQuestion: (text) => {
        const clean = text.trim()
        if (!clean) return
        apply((d) => (d.reportQuestions.includes(clean) ? d : { ...d, reportQuestions: [...d.reportQuestions, clean] }))
      },
      removeReportQuestion: (text) =>
        apply((d) => ({ ...d, reportQuestions: d.reportQuestions.filter((q) => q !== text) })),
      setDoctorNotes: (text) => apply((d) => ({ ...d, doctorNotes: text })),
      updateSettings: (patch) =>
        apply((d) => ({
          ...d,
          settings: {
            notifications: { ...d.settings.notifications, ...(patch.notifications ?? {}) },
            privacy: { ...d.settings.privacy, ...(patch.privacy ?? {}) },
          },
        })),
      markReportRead: (weekKey) => {
        const already = dataRef.current.completedReports.includes(weekKey)
        apply((d) =>
          d.completedReports.includes(weekKey) ? d : { ...d, completedReports: [...d.completedReports, weekKey] },
        )
        if (!already) {
          celebrate(`report-${weekKey}`, 'Weekly report complete', 'A gentle moment to appreciate how you cared for yourself.')
        }
      },
      removeSampleData: () => {
        apply((d) => {
          const logs: Record<DateKey, DailyLog> = {}
          for (const [key, log] of Object.entries(d.logs)) {
            if (!log.sample) logs[key] = log
          }
          return {
            ...d,
            periods: stripSampleData(d.periods),
            meals: stripSampleData(d.meals),
            journal: stripSampleData(d.journal),
            medications: stripSampleData(d.medications),
            logs,
            sampleLoaded: false,
          }
        })
        toast.success('Sample data removed', { description: 'Your space now holds only what you add.' })
      },
      loadSampleData: () => {
        apply((d) => {
          const logs: Record<DateKey, DailyLog> = {}
          for (const [key, log] of Object.entries(d.logs)) {
            if (!log.sample) logs[key] = log
          }
          const cleaned: LunaData = {
            ...d,
            periods: stripSampleData(d.periods),
            meals: stripSampleData(d.meals),
            journal: stripSampleData(d.journal),
            medications: stripSampleData(d.medications),
            logs,
          }
          const sample = buildSampleBundle(todayKey())
          return {
            ...cleaned,
            periods: [...cleaned.periods, ...sample.periods],
            meals: [...cleaned.meals, ...sample.meals],
            logs: { ...sample.logs, ...cleaned.logs },
            journal: [...sample.journal, ...cleaned.journal],
            medications: [...cleaned.medications, ...sample.medications],
            savedAffirmations: Array.from(new Set([...cleaned.savedAffirmations, ...sample.savedAffirmations])),
            favoriteFoods: Array.from(new Set([...cleaned.favoriteFoods, ...sample.favoriteFoods])),
            sampleLoaded: true,
          }
        })
        toast.success('Sample data loaded', { description: 'Clearly labelled demo records are ready to explore.' })
      },
      resetAllData: () => {
        const fresh = createEmptyDataFor(accountRef.current.name)
        dataRef.current = fresh
        setData(fresh)
        scheduleSave()
        toast.success('All data cleared', { description: 'Your space is a fresh page.' })
      },
      exportData: () => JSON.stringify(data, null, 2),
    }
  }, [data, account, apply, patchLog, celebrate, scheduleSave, flushSave])

  return <LunaContext.Provider value={value}>{children}</LunaContext.Provider>
}

export function useLuna(): LunaContextValue {
  const context = useContext(LunaContext)
  if (!context) throw new Error('useLuna must be used inside LunaProvider')
  return context
}

export function todayLog(data: LunaData, date: DateKey = todayKey()): DailyLog {
  return data.logs[date] ?? emptyLog(date)
}
