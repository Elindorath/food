import { STATUS_CODES } from 'node:http'

import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common'

import { PROBLEM_MEDIA_TYPE, ProblemException } from './problem.ts'

import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'

const FIRST_SERVER_ERROR_STATUS = 500

// The response carries only the members built here, never the message of an exception.
@Catch()
export class ProblemFilter implements ExceptionFilter {

  private readonly logger = new Logger(ProblemFilter.name)

  private toProblem(exception: unknown, request: FastifyRequest) {
    if (exception instanceof ProblemException) {
      if (exception.code === 'validation-failed') {
        this.logger.warn({
          fields: exception.members.errors?.map((error) => {
            return error.pointer ?? error.parameter
          }),
          method: request.method,
          msg: 'input validation failed',
          route: request.routeOptions.url,
        })
      }

      return exception.toProblem()
    }

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR

    return { status, title: STATUS_CODES[status] ?? 'Error', type: 'about:blank' }
  }

  public catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp()
    const reply = http.getResponse<FastifyReply>()
    const problem = this.toProblem(exception, http.getRequest<FastifyRequest>())

    // pino-http logs the request with this error rather than a generic one.
    if (problem.status >= FIRST_SERVER_ERROR_STATUS && Error.isError(exception)) {
      reply.raw.err = exception
    }

    return reply.status(problem.status)
      .type(PROBLEM_MEDIA_TYPE)
      .send(problem)
  }

}
