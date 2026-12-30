import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Query, SerializeOptions, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { administratorProblemSchema } from './administration-problem.ts'
import { AdministratorGuard } from './administrator.guard.ts'
import { adminParametersSchema } from './admin-parameters-schema.ts'
import { AdminUsersService } from './admin-users.service.ts'
import { adminUserPageSchema, adminUserQuerySchema } from './admin-user-schema.ts'

import type { AdminParameters } from './admin-parameters-schema.ts'
import type { AdminUserQuery } from './admin-user-schema.ts'

const ownAccountProblemSchema = createProblemSchema('OwnAccountProblem', ['own-account'])
const accountRequiredProblemSchema = createProblemSchema('AccountRequiredProblem', ['account-required'])

@Controller('admin/users')
@UseGuards(AdministratorGuard)
@ApiResponse({ standardSchema: administratorProblemSchema, status: HttpStatus.FORBIDDEN })
@ApiTags('admin')
class AdminUsersController {

  public constructor(private readonly adminUsersService: AdminUsersService) {
    // Dependencies are parameter properties.
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteUser', summary: 'Delete the account and the data of another user. The recipes stay, without author name, and the ratings stay in the averages' })
  @ApiResponse({ description: 'Deleted', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: ownAccountProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async delete(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: adminParametersSchema }) { id }: AdminParameters) {
    await this.adminUsersService.delete(principal, id)
  }

  @Get()
  @ApiOperation({ operationId: 'listUsers', summary: 'List the accounts, or the guests, newest first' })
  @ApiResponse({ standardSchema: adminUserPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: adminUserPageSchema })
  public async list(@Query({ schema: adminUserQuerySchema }) query: AdminUserQuery) {
    return this.adminUsersService.search(query)
  }

  @Delete(':id/sessions')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteUserSessions', summary: 'Sign an account out of every device. Refused for a guest, who could not sign in again' })
  @ApiResponse({ description: 'Signed out', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: accountRequiredProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async revokeSessions(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: adminParametersSchema }) { id }: AdminParameters) {
    await this.adminUsersService.revokeSessions(principal, id)
  }

}

export { AdminUsersController }
