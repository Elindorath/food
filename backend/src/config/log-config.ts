import * as z from 'zod'

import { readEnvironment } from './environment.ts'

export type LogConfig = ReturnType<typeof getLogConfig>

export const getLogConfig = () => {
  const environment = readEnvironment({
    // `pretty` needs `pino-pretty`, a development dependency.
    LOG_FORMAT: z.enum(['json', 'pretty']).default('json'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  })

  return {
    format: environment.LOG_FORMAT,
    level: environment.LOG_LEVEL,
  }
}
