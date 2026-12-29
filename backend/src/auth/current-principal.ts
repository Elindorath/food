import { createParamDecorator } from '@nestjs/common'

import type { ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

import type { SessionPrincipal } from './sessions.ts'

// Set by `SessionGuard`, which runs on every non-public route. Undefined without a session on an `optionalSession` route.
const currentPrincipal = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<FastifyRequest & { session: SessionPrincipal; }>().session
})

export { currentPrincipal }
