import { Controller, Delete, Get, HttpCode, HttpStatus, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { AccountsService } from '../auth/accounts.service.ts'
import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { authenticationProblemSchema } from '../problems/problem.ts'

import { currentUserSchema } from './current-user-schema.ts'

@Controller('me')
@ApiTags('users')
class MeController {

  public constructor(private readonly accountsService: AccountsService) {
    // Dependencies are parameter properties.
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteAccount', summary: 'Delete the account and the data of the caller. The recipes stay, without author name, and the ratings stay in the averages' })
  @ApiResponse({ description: 'Deleted', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  public async delete(@currentPrincipal() principal: SessionPrincipal) {
    await this.accountsService.delete(principal)
  }

  // Read from the session, without a database query.
  @Get()
  @ApiOperation({ operationId: 'getCurrentUser', summary: 'Get the user of the session' })
  @ApiResponse({ standardSchema: currentUserSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @SerializeOptions({ schema: currentUserSchema })
  // eslint-disable-next-line @typescript-eslint/class-methods-use-this -- Nest routes are instance methods; this one uses no dependency.
  public get(@currentPrincipal() principal: SessionPrincipal) {
    return { id: principal.userId }
  }

}

export { MeController }
