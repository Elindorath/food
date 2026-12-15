import * as z from 'zod'

import { readEnvironment } from './environment.ts'

const DEVELOPMENT = 'development'

export type AuthConfig = ReturnType<typeof getAuthConfig>

export const getAuthConfig = (environment: string) => {
  const { DEV_SESSION_USER_ID: developmentSessionUserId } = readEnvironment({
    // The user every request acts as. Refused outside development.
    DEV_SESSION_USER_ID: z.uuid().optional(),
  })

  if (developmentSessionUserId !== undefined && environment !== DEVELOPMENT) {
    throw new Error(`DEV_SESSION_USER_ID is only allowed when ENV=${DEVELOPMENT}`)
  }

  return {
    developmentSessionUserId,
  }
}
