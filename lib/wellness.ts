import 'server-only'
import { db, ensureSchema } from '@/lib/db'
import { wellnessData } from '@/lib/db/schema'
import { createEmptyDataFor, parseStoredData, sanitizeWellnessData } from '@/lib/data'
import type { LunaData } from '@/lib/types'
import { wellnessOwnerCondition } from './wellness-ownership'

const MAX_PAYLOAD_BYTES = 25_000_000

export class WellnessPayloadError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.name = 'WellnessPayloadError'
    this.status = status
  }
}

export async function loadWellnessData(userId: string, userName: string): Promise<LunaData> {
  await ensureSchema()
  const rows = await db.select().from(wellnessData).where(wellnessOwnerCondition(userId)).limit(1)
  const stored = rows[0] ? parseStoredData(rows[0].data) : null
  if (stored) return stored

  // New accounts always start with an empty journal. Demo data is opt-in from Settings.
  const empty = createEmptyDataFor(userName)
  await db
    .insert(wellnessData)
    .values({ userId, data: JSON.stringify(empty), updatedAt: new Date() })
    .onConflictDoNothing()
  // Re-read after insert to handle concurrent first requests safely.
  const created = await db.select().from(wellnessData).where(wellnessOwnerCondition(userId)).limit(1)
  return created[0] ? (parseStoredData(created[0].data) ?? empty) : empty
}

export async function saveWellnessData(userId: string, input: unknown): Promise<{ updatedAt: string }> {
  await ensureSchema()
  let data: LunaData
  try {
    data = sanitizeWellnessData(input)
  } catch {
    throw new WellnessPayloadError('Those records could not be read. Please refresh and try again.')
  }
  const json = JSON.stringify(data)
  if (json.length > MAX_PAYLOAD_BYTES) {
    throw new WellnessPayloadError(
      'Your records are larger than LunaCare can store right now. Try removing a few large photos.',
      413,
    )
  }
  const updatedAt = new Date()
  await db
    .insert(wellnessData)
    .values({ userId, data: json, updatedAt })
    .onConflictDoUpdate({ target: wellnessData.userId, set: { data: json, updatedAt } })
  return { updatedAt: updatedAt.toISOString() }
}
