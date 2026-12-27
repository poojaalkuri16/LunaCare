type StorageAccess = Pick<Storage, 'getItem' | 'removeItem'>
type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

export type LegacyJournalMigrationResult = 'not-owner' | 'no-data' | 'migrated' | 'failed'

export async function migrateLegacyJournal(
  {
    storageKey,
    parseData,
    fetcher = fetch,
    getStorage = () => window.localStorage,
  }: {
    storageKey: string
    parseData: (raw: string | null) => unknown | null
    fetcher?: Fetcher
    getStorage?: () => StorageAccess
  },
): Promise<LegacyJournalMigrationResult> {
  try {
    const accessResponse = await fetcher('/api/wellness/legacy-import', { cache: 'no-store' })
    if (!accessResponse.ok) return 'failed'

    const access = (await accessResponse.json()) as { canImport?: unknown }
    if (access.canImport !== true) return 'not-owner'

    const storage = getStorage()
    const raw = storage.getItem(storageKey)
    if (raw === null) return 'no-data'

    const data = parseData(raw)
    if (!data) return 'failed'

    const response = await fetcher('/api/wellness/legacy-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data }),
      cache: 'no-store',
    })
    if (!response.ok) return 'failed'

    const result = (await response.json()) as { verified?: unknown }
    if (result.verified !== true) return 'failed'

    storage.removeItem(storageKey)
    return 'migrated'
  } catch {
    return 'failed'
  }
}
