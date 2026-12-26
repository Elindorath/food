import { Controller, Delete, Get, HttpCode, HttpStatus, Param, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { authenticationProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { passkeyListSchema, passkeyParametersSchema } from './auth-schema.ts'
import { currentPrincipal } from './current-principal.ts'
import { PasskeysService } from './passkeys.service.ts'

import type { PasskeyParameters } from './auth-schema.ts'
import type { SessionPrincipal } from './sessions.ts'

@Controller('me/passkeys')
@ApiTags('auth')
class MyPasskeysController {

  public constructor(private readonly passkeysService: PasskeysService) {
    // Dependencies are parameter properties.
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deletePasskey', summary: 'Delete a passkey of the caller. The sessions it opened stay open' })
  @ApiResponse({ description: 'Deleted', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @ApiResponse({ description: 'Not a passkey of the caller', status: HttpStatus.NOT_FOUND })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async delete(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: passkeyParametersSchema }) { id }: PasskeyParameters) {
    await this.passkeysService.delete(principal, id)
  }

  @Get()
  @ApiOperation({ operationId: 'listPasskeys', summary: 'List the passkeys of the caller, oldest first' })
  @ApiResponse({ standardSchema: passkeyListSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @SerializeOptions({ schema: passkeyListSchema })
  public async list(@currentPrincipal() principal: SessionPrincipal) {
    return { items: await this.passkeysService.list(principal) }
  }

}

export { MyPasskeysController }
