export function createWellnessPersistence<T>(
  saveSnapshot: (snapshot: T) => Promise<void>,
  onFailure: (error: unknown, retry: (snapshot: T) => Promise<void>) => void,
  onSuccess: () => void = () => undefined,
) {
  let chain: Promise<void> = Promise.resolve()

  const persist = (snapshot: T): Promise<void> => {
    const attempt = chain.catch(() => undefined).then(() => saveSnapshot(snapshot))
    chain = attempt
    void attempt.then(
      () => onSuccess(),
      (error) => onFailure(error, persist),
    )
    return attempt
  }

  const flush = async (snapshot: T, hasPendingSave: boolean): Promise<void> => {
    if (hasPendingSave) {
      await persist(snapshot)
      return
    }

    try {
      await chain
    } catch {
      await persist(snapshot)
    }
  }

  return { persist, flush }
}
