interface SignOutResult {
  error?: unknown
}

export type SignOutOutcome = 'signed-out' | 'save-failed' | 'sign-out-failed'

export async function signOutAfterFlush(
  flushSave: () => Promise<void>,
  requestSignOut: () => Promise<SignOutResult>,
  onSuccess: () => void,
): Promise<SignOutOutcome> {
  try {
    await flushSave()
  } catch {
    return 'save-failed'
  }

  try {
    const result = await requestSignOut()
    if (result.error != null) return 'sign-out-failed'
  } catch {
    return 'sign-out-failed'
  }

  onSuccess()
  return 'signed-out'
}
