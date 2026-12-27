import { bigint, boolean, text, uuid } from 'drizzle-orm/pg-core'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { bytea } from './column-helpers/bytea.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { userTable } from './user-table.ts'

const [passkeyTable, passkeyTriggers] = pgEntityTable(
  'passkey',
  {
    userId: uuid('user_id').notNull(),
    // Base64url, chosen by the device.
    credentialId: text('credential_id').notNull(),
    // COSE key.
    publicKey: bytea('public_key').notNull(),
    // Unsigned 32-bit counter; stays 0 for a synced passkey.
    counter: bigint('counter', { mode: 'number' }).notNull(),
    // How the device can be reached, given back to it in later options.
    transports: text('transports').array().notNull(),
    isBackedUp: boolean('is_backed_up').notNull(),
    lastUsedAt: buildTimestamp('last_used_at'),
  },
  {
    privileges: { app_readonly: [], app_runtime: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
    versioned: false,
    businessKey: (table) => {
      return [table.credentialId]
    },
    foreignKeys: (table) => {
      return [{ columns: [table.userId], onDelete: 'cascade', references: [userTable.id] }]
    },
  },
)

export {
  passkeyTable,
  passkeyTriggers,
}
