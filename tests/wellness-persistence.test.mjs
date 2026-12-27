import assert from 'node:assert/strict'
import test from 'node:test'
import { createWellnessPersistence } from '../lib/wellness-persistence.ts'

test('a failed wellness save rejects and reports the failure', async () => {
  const failures = []
  const persistence = createWellnessPersistence(
    async () => {
      throw new Error('database unavailable')
    },
    (error) => failures.push(error),
  )

  await assert.rejects(persistence.persist({ version: 1 }), /database unavailable/)
  assert.equal(failures.length, 1)
  assert.match(failures[0].message, /database unavailable/)
})

test('a failed save can be retried successfully during flush', async () => {
  const attempts = []
  const failures = []
  const persistence = createWellnessPersistence(
    async (snapshot) => {
      attempts.push(snapshot.version)
      if (attempts.length === 1) throw new Error('temporary failure')
    },
    (error) => failures.push(error),
  )
  const snapshot = { version: 2 }

  await assert.rejects(persistence.persist(snapshot), /temporary failure/)
  await persistence.flush(snapshot, false)

  assert.deepEqual(attempts, [2, 2])
  assert.equal(failures.length, 1)
})

test('flush rejects when its persistence attempt fails', async () => {
  const persistence = createWellnessPersistence(
    async () => {
      throw new Error('still offline')
    },
    () => undefined,
  )

  await assert.rejects(persistence.flush({ version: 3 }, true), /still offline/)
})
