import { index, integer, pgEnum } from 'drizzle-orm/pg-core'

import { bytea } from './column-helpers/bytea.ts'
import { withDefault } from './column-helpers/with-default.ts'
import { pgEphemeralTable } from './table-kinds/ephemeral.ts'
import { indexName } from './table-kinds/object-names.ts'

const emailCodePurposeEnum = pgEnum('email_code_purpose', ['SIGN_UP', 'RECOVERY'])

/*
 * The codes sent by email. A row outlives its code: those of the last hour count against the limit of an address.
 * No address and no code is readable here.
 */
const emailCodeTable = pgEphemeralTable(
  'email_code',
  {
    // HMAC of the address.
    emailHash: bytea('email_hash').notNull(),
    purpose: emailCodePurposeEnum('purpose').notNull(),
    // HMAC of the code. Null once used or replaced, and when the email sent held no code.
    codeHash: bytea('code_hash'),
    attempts: withDefault(integer('attempts').notNull(), 0),
  },
  {
    lifetime: Temporal.Duration.from({ hours: 1 }),
    privileges: { app_readonly: [], app_runtime: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
    queue: false,
    extraConfig: (table) => {
      return [index(indexName(table.emailHash)).on(table.emailHash)]
    },
  },
)

export {
  emailCodePurposeEnum,
  emailCodeTable,
}
