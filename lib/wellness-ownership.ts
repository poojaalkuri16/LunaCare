import { eq } from 'drizzle-orm'
import { wellnessData } from './db/schema.ts'

export function wellnessOwnerCondition(userId: string) {
  if (!userId) throw new Error('A signed-in user ID is required to access wellness data.')
  return eq(wellnessData.userId, userId)
}
