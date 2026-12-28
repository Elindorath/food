import { Body, Controller, HttpCode, HttpStatus, Post, SerializeOptions, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { AccountRecoveryService } from './account-recovery.service.ts'
import { accountRecoverySchema, emailCodeRequestSchema, passkeyCreationOptionsSchema, recoveryOptionsRequestSchema, sessionTokensSchema } from './auth-schema.ts'
import { publicRoute } from './public-route.ts'

import type { AccountRecovery, EmailCodeRequest, RecoveryOptionsRequest } from './auth-schema.ts'

const sendRecoveryCodeProblemSchema = createProblemSchema('SendRecoveryCodeProblem', ['too-many-email-codes'])
const createRecoveryOptionsProblemSchema = createProblemSchema('CreateRecoveryOptionsProblem', ['email-code-rejected'])
const accountRecoveryProblemSchema = createProblemSchema('AccountRecoveryProblem', ['passkey-rejected'])

@Controller('account-recovery')
@UseGuards(ThrottlerGuard)
@ApiTags('auth')
@publicRoute()
class AccountRecoveryController {

  public constructor(private readonly accountRecoveryService: AccountRecoveryService) {
    // Dependencies are parameter properties.
  }

  @Post()
  @ApiOperation({ operationId: 'recoverAccount', security: [], summary: 'Add a passkey to an account, close its other sessions and open one' })
  @ApiResponse({ description: 'Recovered', standardSchema: sessionTokensSchema, status: HttpStatus.CREATED })
  @ApiResponse({ standardSchema: accountRecoveryProblemSchema, status: HttpStatus.FORBIDDEN })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: sessionTokensSchema })
  public async create(@Body({ schema: accountRecoverySchema }) input: AccountRecovery) {
    return this.accountRecoveryService.recover(input)
  }

  @Post('passkey-options')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: 'createRecoveryOptions', security: [], summary: 'Exchange the code sent to the address of an account for the options to create a passkey' })
  @ApiResponse({ standardSchema: passkeyCreationOptionsSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: createRecoveryOptionsProblemSchema, status: HttpStatus.FORBIDDEN })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: passkeyCreationOptionsSchema })
  public async createOptions(@Body({ schema: recoveryOptionsRequestSchema }) input: RecoveryOptionsRequest) {
    return this.accountRecoveryService.createOptions(input)
  }

  @Post('email-code')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ operationId: 'sendRecoveryCode', security: [], summary: 'Send a code to the address of an account, to recover it. An address without an account receives an email that says so' })
  @ApiResponse({ description: 'Sent, with or without an account', status: HttpStatus.ACCEPTED })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @ApiResponse({ standardSchema: sendRecoveryCodeProblemSchema, status: HttpStatus.TOO_MANY_REQUESTS })
  public async sendCode(@Body({ schema: emailCodeRequestSchema }) { email }: EmailCodeRequest) {
    await this.accountRecoveryService.sendCode(email)
  }

}

export { AccountRecoveryController }
