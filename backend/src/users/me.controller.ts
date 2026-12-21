import { Controller, Get, HttpStatus, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { createProblemSchema } from '../problems/problem.ts'

import { currentUserSchema } from './current-user-schema.ts'

const authenticationProblemSchema = createProblemSchema('AuthenticationProblem', ['authentication-required'])

@Controller('me')
@ApiTags('users')
class MeController {

  // Read from the session, without a database query.
  @Get()
  @ApiOperation({ operationId: 'getCurrentUser', summary: 'Get the user of the session' })
  @ApiResponse({ standardSchema: currentUserSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @SerializeOptions({ schema: currentUserSchema })
  // eslint-disable-next-line @typescript-eslint/class-methods-use-this -- Nest routes are instance methods; this one needs no dependency.
  public get(@currentPrincipal() principal: SessionPrincipal) {
    return { id: principal.userId }
  }

}

export { MeController }
