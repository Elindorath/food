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

  @Get()
  @ApiOperation({ operationId: 'getCurrentUser', summary: 'Get the user of the session. A guest has no name and no address' })
  @ApiResponse({ standardSchema: currentUserSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @SerializeOptions({ schema: currentUserSchema })
  public async get(@currentPrincipal() principal: SessionPrincipal) {
    return this.accountsService.get(principal)
  }

}

export { MeController }
