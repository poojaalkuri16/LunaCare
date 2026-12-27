import type { Client } from '@libsql/client'
import { isConfiguredInvitationOwner } from './invitation-access.ts'
import type { LunaData } from './types.ts'

const MAX_PAYLOAD_BYTES = 25_000_000

export type LegacyWellnessMigrationResult = 'migrated' | 'already-migrated' | 'not-owner' | 'existing-data'

interface LegacyWellnessDataCodec {
  sanitize: (input: unknown) => LunaData
  parse: (raw: string | null) => LunaData | null
  emptyFor: (name: string) => LunaData
}

export function createLegacyWellnessMigrationService(
  database: Pick<Client, 'transaction'>,
  configuredOwnerId: string | undefined,
  codec: LegacyWellnessDataCodec,
  now: () => Date = () => new Date(),
) {
  return {
    async migrate(userId: string, userName: string, input: unknown): Promise<LegacyWellnessMigrationResult> {
      if (!isConfiguredInvitationOwner(userId, configuredOwnerId)) return 'not-owner'

      const data = codec.sanitize(input)
      const serializedData = JSON.stringify(data)
      if (!serializedData) throw new Error('Legacy wellness data could not be serialized.')
      if (Buffer.byteLength(serializedData, 'utf8') > MAX_PAYLOAD_BYTES) {
        throw new Error('Legacy wellness data exceeds the supported size.')
      }
      const emptyData = JSON.stringify(codec.sanitize(codec.emptyFor(userName)))
      const updatedAt = now().getTime()
      const transaction = await database.transaction('write')

      try {
        const existingRows = await transaction.execute({
          sql: 'SELECT data FROM wellness_data WHERE user_id = ?',
          args: [userId],
        })
        if (existingRows.rows.length > 0) {
          const raw = existingRows.rows[0].data
          const current = typeof raw === 'string' ? codec.parse(raw) : null
          const currentData = current ? JSON.stringify(current) : null

          if (currentData === serializedData) {
            await transaction.commit()
            return 'already-migrated'
          }
          if (currentData !== emptyData) {
            await transaction.rollback()
            return 'existing-data'
          }

          const updated = await transaction.execute({
            sql: 'UPDATE wellness_data SET data = ?, updated_at = ? WHERE user_id = ? AND data = ?',
            args: [serializedData, updatedAt, userId, raw],
          })
          if (updated.rowsAffected !== 1) {
            await transaction.rollback()
            return 'existing-data'
          }
        } else {
          await transaction.execute({
            sql: 'INSERT INTO wellness_data (user_id, data, updated_at) VALUES (?, ?, ?)',
            args: [userId, serializedData, updatedAt],
          })
        }

        const verifiedRows = await transaction.execute({
          sql: 'SELECT data FROM wellness_data WHERE user_id = ?',
          args: [userId],
        })
        const verifiedRaw = verifiedRows.rows[0]?.data
        const verified = typeof verifiedRaw === 'string' ? codec.parse(verifiedRaw) : null
        if (!verified || JSON.stringify(verified) !== serializedData) {
          throw new Error('Legacy wellness data persistence could not be verified.')
        }

        await transaction.commit()
        return 'migrated'
      } catch (error) {
        await transaction.rollback()
        throw error
      }
    },
  }
}
