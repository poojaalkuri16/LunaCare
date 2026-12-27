import assert from 'node:assert/strict'
import test from 'node:test'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { wellnessData } from '../lib/db/schema.ts'
import { wellnessOwnerCondition } from '../lib/wellness-ownership.ts'

test('wellness data queries return only records owned by the requested user', async () => {
  const client = createClient({ url: 'file::memory:' })
  try {
    await client.execute(`
      CREATE TABLE wellness_data (
        user_id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)
    await client.batch(
      [
        {
          sql: 'INSERT INTO wellness_data (user_id, data, updated_at) VALUES (?, ?, ?)',
          args: ['owner-a', '{"customFoods":[{"id":"custom-food-a","name":"Private A food"}]}', 1],
        },
        {
          sql: 'INSERT INTO wellness_data (user_id, data, updated_at) VALUES (?, ?, ?)',
          args: ['owner-b', '{"customFoods":[{"id":"custom-food-b","name":"Private B food"}]}', 2],
        },
      ],
      'write',
    )

    const db = drizzle(client, { schema: { wellnessData } })
    const ownerARecords = await db
      .select()
      .from(wellnessData)
      .where(wellnessOwnerCondition('owner-a'))

    assert.equal(ownerARecords.length, 1)
    assert.equal(ownerARecords[0].userId, 'owner-a')
    assert.equal(ownerARecords[0].data, '{"customFoods":[{"id":"custom-food-a","name":"Private A food"}]}')

    const ownerBRecords = await db
      .select()
      .from(wellnessData)
      .where(wellnessOwnerCondition('owner-b'))

    assert.equal(ownerBRecords.length, 1)
    assert.equal(ownerBRecords[0].userId, 'owner-b')
    assert.equal(ownerBRecords[0].data, '{"customFoods":[{"id":"custom-food-b","name":"Private B food"}]}')
  } finally {
    await client.close()
  }
})

test('wellness ownership filters reject missing user IDs', () => {
  assert.throws(() => wellnessOwnerCondition(''), /signed-in user ID/)
})
