import * as z from 'zod'

import { getApiConfig } from './api-config.ts'
import { getAuthConfig } from './auth-config.ts'
import { getDatabaseConfig } from './database-config.ts'
import { port, readEnvironment } from './environment.ts'
import { getLogConfig } from './log-config.ts'
import { getMailConfig } from './mail-config.ts'

const DEFAULT_PORT = 9_000

export type Config = ReturnType<typeof getConfig>

export const getConfig = () => {
  const environment = readEnvironment({
    ENV: z.enum(['development', 'staging', 'production']),
    PORT: port().default(DEFAULT_PORT),
  })

  return {
    api: getApiConfig(),
    app: {
      name: 'food',
      port: environment.PORT,
    },
    auth: getAuthConfig(environment.ENV),
    database: getDatabaseConfig(),
    log: getLogConfig(),
    mail: getMailConfig(environment.ENV),
  }
}
