import type { LogConfig } from '../config/log-config.ts'

import { serializeError } from './serialize-error.ts'

import type { Params } from 'nestjs-pino'

const FIRST_SERVER_ERROR_STATUS = 500

export const getLoggerParameters = (config: LogConfig): Params => {
  return {
    pinoHttp: {
      level: config.level,
      // Binds only `reqId` to logs emitted during a request; the request itself is logged once, on completion.
      quietReqLogger: true,
      redact: ['req.headers.authorization', 'req.headers.cookie', 'password', '*.password'],
      serializers: { err: serializeError },
      ...(config.format === 'pretty' && { transport: { target: 'pino-pretty' } }),
      customLogLevel: (_request, response) => {
        return response.statusCode >= FIRST_SERVER_ERROR_STATUS ? 'error' : 'info'
      },
    },
  }
}
