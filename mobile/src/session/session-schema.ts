import * as z from 'zod'

import { parseJson } from '@/utils/parse-json'

import type { SessionTokens } from '@/services/api/gen/types/SessionTokens'

const sessionSchema = z.object({
  userId: z.string(),
  accessToken: z.string(),
  accessTokenExpiresAt: z.string(),
  // Absent from the sessions stored before there were guests.
  isGuest: z.boolean().default(false),
  refreshToken: z.string(),
}) satisfies z.ZodType<SessionTokens>

/** The session stored as `value`; undefined when there is none, or it no longer parses. */
export const parseSession = (value: string | null) => {
  return value === null ? undefined : sessionSchema.safeParse(parseJson(value)).data
}
