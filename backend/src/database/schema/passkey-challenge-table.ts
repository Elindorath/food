import { pgEnum, unique, uuid } from 'drizzle-orm/pg-core'

import { bytea } from './column-helpers/bytea.ts'
import { pgEphemeralTable } from './table-kinds/ephemeral.ts'
import { uniqueName } from './table-kinds/object-names.ts'

const passkeyChallengePurposeEnum = pgEnum('passkey_challenge_purpose', ['SIGN_UP', 'RECOVERY', 'AUTHENTICATION'])

// The challenges waiting for the response of a device. The first response deletes its challenge, valid or not.
const passkeyChallengeTable = pgEphemeralTable(
  'passkey_challenge',
  {
    // SHA-256 of the challenge.
    challengeHash: bytea('challenge_hash').notNull(),
    purpose: passkeyChallengePurposeEnum('purpose').notNull(),
    // The account that registers a passkey, null for an authentication. No foreign key: a sign-up creates it later.
    userId: uuid('user_id'),
    // For a sign-up, HMAC of the address the code verified.
    emailHash: bytea('email_hash'),
  },
  {
    lifetime: Temporal.Duration.from({ minutes: 5 }),
    privileges: { app_readonly: [], app_runtime: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
    queue: false,
    extraConfig: (table) => {
      return [unique(uniqueName(table.challengeHash)).on(table.challengeHash)]
    },
  },
)

export {
  passkeyChallengePurposeEnum,
  passkeyChallengeTable,
}
