import { uuid } from 'drizzle-orm/pg-core'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { bytea } from './column-helpers/bytea.ts'
import { pgEphemeralTable } from './table-kinds/ephemeral.ts'
import { userTable } from './user-table.ts'

/*
 * The sessions of the app, started at `created_at`. The hashes are the SHA-256 of the verifier of each token.
 * `expires_at` moves at each refresh, up to a year after the start.
 */
const userSessionTable = pgEphemeralTable(
  'user_session',
  {
    userId: uuid('user_id').notNull(),
    accessTokenHash: bytea('access_token_hash').notNull(),
    accessTokenExpiresAt: buildTimestamp('access_token_expires_at').notNull(),
    refreshTokenHash: bytea('refresh_token_hash').notNull(),
    // The refresh token the active one replaced, still accepted: its response may have been lost. Null until the first refresh.
    parentRefreshTokenHash: bytea('parent_refresh_token_hash'),
    revokedAt: buildTimestamp('revoked_at'),
  },
  {
    lifetime: Temporal.Duration.from({ hours: 2_160 }),
    privileges: { app_readonly: [], app_runtime: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
    queue: false,
    foreignKeys: (table) => {
      return [{ columns: [table.userId], onDelete: 'cascade', references: [userTable.id] }]
    },
  },
)

export {
  userSessionTable,
}
