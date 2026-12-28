import { randomUUID } from 'node:crypto'
import process from 'node:process'

import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter } from '@nestjs/platform-fastify'
import { SwaggerModule } from '@nestjs/swagger'
import { Logger, PinoLogger } from 'nestjs-pino'

import { AppModule } from './app.module.ts'
import { useHttpConventions } from './common/http/http-conventions.ts'
import { getApiConfig } from './config/api-config.ts'
import { getLogConfig } from './config/log-config.ts'
import { getLoggerParameters } from './logger/logger-parameters.ts'
import { createOpenApiDocument } from './openapi/document.ts'

import type { IncomingMessage } from 'node:http'
import type { Http2ServerRequest } from 'node:http2'

import type { NestFastifyApplication } from '@nestjs/platform-fastify'

import type { Config } from './config/config.ts'

async function bootstrap() {
  const loggerParameters = getLoggerParameters(getLogConfig())

  /*
   * Built before the app so that a failure while creating it is logged by pino.
   * LoggerModule reuses the pino instance created here: both must receive the same parameters.
   */
  const logger = new Logger(new PinoLogger(loggerParameters), loggerParameters)

  const app = await NestFactory.create(
    AppModule,
    new FastifyAdapter({
      // Fastify assigns the request id before Nest middleware runs: pino-http reuses it.
      genReqId: (request: Http2ServerRequest | IncomingMessage) => {
        return request.headers['x-request-id']?.toString() ?? randomUUID()
      },
      trustProxy: getApiConfig().trustedProxies ?? false,
    }),
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS types its options as a class and expects a literal.
    { logger },
  )

  useHttpConventions(app)
  app.enableShutdownHooks()

  try {
    await serve(app, logger)
  } catch (error) {
    logger.fatal({ err: error, msg: 'Application failed to start' })
    // Releases the database pool and the server so that the process ends on its own.
    await app.close()
    process.exitCode = 1
  }
}

// Serves the API and its documentation on the configured port.
async function serve(app: NestFastifyApplication, logger: Logger) {
  const configService = app.get<ConfigService<Config>>(ConfigService)
  const port = configService.getOrThrow('app.port', { infer: true })

  SwaggerModule.setup('docs', app, createOpenApiDocument(app), {
    customSiteTitle: 'Food API',
  })

  await app.listen(port, '0.0.0.0')
  logger.log(`Application is running on: http://localhost:${port}`)
  logger.log(`Swagger documentation available at: http://localhost:${port}/docs`)
}

await bootstrap()
