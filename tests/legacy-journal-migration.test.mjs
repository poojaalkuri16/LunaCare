import assert from 'node:assert/strict'
import test from 'node:test'
import { createClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { createLegacyWellnessMigrationService } from '../lib/legacy-wellness-migration.ts'
import { migrateLegacyJournal } from '../lib/legacy-journal-client.ts'
import { drizzle } from 'drizzle-orm/libsql'
import { wellnessData } from '../lib/db/schema.ts'

const dataCodec = {
  sanitize(input) {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new Error('invalid data')
    }
    return JSON.parse(JSON.stringify(input))
  },
  parse(raw) {
    if (!raw) return null
    try {
      return this.sanitize(JSON.parse(raw))
    } catch {
      return null
    }
  },
  emptyFor(name) {
    return { profile: { name }, periods: [] }
  },
}

function emptyData(name) {
  return { profile: { name }, periods: [] }
}

function withPeriod(data, id, startDate) {
  data.periods.push({
    id,
    startDate,
    flow: 'medium',
    cramps: 0,
    pain: 0,
  })
  return data
}

function createStorage(initialValue) {
  let value = initialValue
  return {
    getItem() {
      return value
    },
    removeItem() {
      value = null
    },
    value() {
      return value
    },
  }
}

test('non-owner sign-in never reads or sends legacy browser data', async () => {
  const storage = {
    getItem() {
      assert.fail('non-owner migration must not inspect browser data')
    },
    removeItem() {
      assert.fail('non-owner migration must not clear browser data')
    },
  }
  const requests = []
  const result = await migrateLegacyJournal(
    {
      storageKey: 'legacy',
      parseData: (raw) => raw && JSON.parse(raw),
      fetcher: async (url, init) => {
        requests.push({ url, init })
        return Response.json({ canImport: false })
      },
      getStorage: () => storage,
    },
  )

  assert.equal(result, 'not-owner')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].init.method, undefined)
})

test('legacy browser data is cleared only after server-verified persistence', async () => {
  const legacy = withPeriod(emptyData('Legacy owner'), 'period-old', '2020-01-01')
  const storage = createStorage(JSON.stringify(legacy))
  const requests = []
  const result = await migrateLegacyJournal(
    {
      storageKey: 'legacy',
      parseData: (raw) => raw && JSON.parse(raw),
      fetcher: async (url, init) => {
        requests.push({ url, init })
        if (!init.method) return Response.json({ canImport: true })
        return Response.json({ ok: true, verified: false })
      },
      getStorage: () => storage,
    },
  )

  assert.equal(result, 'failed')
  assert.notEqual(storage.value(), null)
  assert.equal(requests.length, 2)
})

test('verified owner migration clears the local copy after successful persistence', async () => {
  const legacy = withPeriod(emptyData('Legacy owner'), 'period-old', '2020-01-01')
  const storage = createStorage(JSON.stringify(legacy))
  const requests = []
  const result = await migrateLegacyJournal(
    {
      storageKey: 'legacy',
      parseData: (raw) => raw && JSON.parse(raw),
      fetcher: async (url, init) => {
        requests.push({ url, init })
        if (!init.method) return Response.json({ canImport: true })
        return Response.json({ ok: true, verified: true })
      },
      getStorage: () => storage,
    },
  )

  assert.equal(result, 'migrated')
  assert.equal(storage.value(), null)
  assert.equal(JSON.parse(requests[1].init.body).data.periods[0].id, 'period-old')
})

test('only the configured owner can migrate into a blank account without overwriting records', async () => {
  const client = createClient({ url: 'file::memory:' })
  try {
    await client.execute(`
      CREATE TABLE wellness_data (
        user_id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)
    const database = drizzle(client, { schema: { wellnessData } })
    const empty = emptyData('Owner')
    await database.insert(wellnessData).values({
      userId: 'owner-id',
      data: JSON.stringify(empty),
      updatedAt: new Date(0),
    })

    const service = createLegacyWellnessMigrationService(client, 'owner-id', dataCodec, () => new Date(1234))
    const legacy = withPeriod(emptyData('Legacy owner'), 'period-old', '2020-01-01')
    assert.equal(await service.migrate('invitee-id', 'Invitee', legacy), 'not-owner')
    assert.equal(await service.migrate('owner-id', 'Owner', legacy), 'migrated')

    const [storedOwner] = await database
      .select()
      .from(wellnessData)
      .where(eq(wellnessData.userId, 'owner-id'))
    assert.deepEqual(dataCodec.parse(storedOwner.data), dataCodec.parse(JSON.stringify(legacy)))

    const existing = withPeriod(emptyData('Invitee'), 'period-existing', '2021-01-01')
    await database.insert(wellnessData).values({
      userId: 'invitee-id',
      data: JSON.stringify(existing),
      updatedAt: new Date(0),
    })
    assert.equal(await service.migrate('owner-id', 'Owner', legacy), 'already-migrated')
    assert.equal(await service.migrate('invitee-id', 'Invitee', legacy), 'not-owner')
    const [storedInvitee] = await database
      .select()
      .from(wellnessData)
      .where(eq(wellnessData.userId, 'invitee-id'))
    assert.deepEqual(dataCodec.parse(storedInvitee.data), dataCodec.parse(JSON.stringify(existing)))
  } finally {
    await client.close()
  }
})

test('migration refuses to overwrite existing owner records', async () => {
  const client = createClient({ url: 'file::memory:' })
  try {
    await client.execute(`
      CREATE TABLE wellness_data (
        user_id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)
    const database = drizzle(client, { schema: { wellnessData } })
    const existing = withPeriod(emptyData('Owner'), 'period-existing', '2021-01-01')
    await database.insert(wellnessData).values({
      userId: 'owner-id',
      data: JSON.stringify(existing),
      updatedAt: new Date(0),
    })
    const legacy = withPeriod(emptyData('Legacy owner'), 'period-old', '2020-01-01')
    const service = createLegacyWellnessMigrationService(client, 'owner-id', dataCodec)

    assert.equal(await service.migrate('owner-id', 'Owner', legacy), 'existing-data')
    const [stored] = await database.select().from(wellnessData)
    assert.deepEqual(dataCodec.parse(stored.data), dataCodec.parse(JSON.stringify(existing)))
  } finally {
    await client.close()
  }
})

test('failed persistence verification rolls back and does not report success', async () => {
  const client = createClient({ url: 'file::memory:' })
  try {
    await client.execute(`
      CREATE TABLE wellness_data (
        user_id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)
    await client.execute(`
      CREATE TRIGGER corrupt_legacy_import
      AFTER INSERT ON wellness_data
      BEGIN
        UPDATE wellness_data SET data = 'corrupt' WHERE user_id = NEW.user_id;
      END
    `)
    const legacy = withPeriod(emptyData('Legacy owner'), 'period-old', '2020-01-01')
    const service = createLegacyWellnessMigrationService(client, 'owner-id', dataCodec)

    await assert.rejects(service.migrate('owner-id', 'Owner', legacy), /persistence could not be verified/)
    const rows = await client.execute('SELECT user_id FROM wellness_data')
    assert.equal(rows.rows.length, 0)
  } finally {
    await client.close()
  }
})
