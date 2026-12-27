import assert from 'node:assert/strict'
import test from 'node:test'
import { signOutAfterFlush } from '../lib/sign-out.ts'

test('navigation happens only after the server confirms sign-out', async () => {
  const events = []
  const result = await signOutAfterFlush(
    async () => events.push('flush'),
    async () => {
      events.push('sign-out')
      return { error: null }
    },
    () => events.push('navigate'),
  )

  assert.equal(result, 'signed-out')
  assert.deepEqual(events, ['flush', 'sign-out', 'navigate'])
})

test('a sign-out error leaves the current route in place', async () => {
  const events = []
  const result = await signOutAfterFlush(
    async () => events.push('flush'),
    async () => {
      events.push('sign-out')
      return { error: new Error('request failed') }
    },
    () => events.push('navigate'),
  )

  assert.equal(result, 'sign-out-failed')
  assert.deepEqual(events, ['flush', 'sign-out'])
})

test('a rejected sign-out request does not navigate', async () => {
  const events = []
  const result = await signOutAfterFlush(
    async () => events.push('flush'),
    async () => {
      events.push('sign-out')
      throw new Error('network failure')
    },
    () => events.push('navigate'),
  )

  assert.equal(result, 'sign-out-failed')
  assert.deepEqual(events, ['flush', 'sign-out'])
})

test('a save failure blocks the sign-out request and navigation', async () => {
  const events = []
  const result = await signOutAfterFlush(
    async () => {
      events.push('flush')
      throw new Error('save failed')
    },
    async () => {
      events.push('sign-out')
      return { error: null }
    },
    () => events.push('navigate'),
  )

  assert.equal(result, 'save-failed')
  assert.deepEqual(events, ['flush'])
})
