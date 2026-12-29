import { Body, Controller, HttpCode, HttpStatus, Post, SerializeOptions, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { authenticationProblemSchema, createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { emailCodeRequestSchema, passkeyCreationOptionsSchema, sessionTokensSchema, signUpOptionsRequestSchema, signUpSchema } from './auth-schema.ts'
import { currentPrincipal } from './current-principal.ts'
import { optionalSession } from './optional-session.ts'
import { publicRoute } from './public-route.ts'
import { SignUpService } from './sign-up.service.ts'

import type { EmailCodeRequest, SignUp, SignUpOptionsRequest } from './auth-schema.ts'
import type { SessionPrincipal } from './sessions.ts'

const sendSignUpCodeProblemSchema = createProblemSchema('SendSignUpCodeProblem', ['too-many-email-codes'])
const createSignUpOptionsProblemSchema = createProblemSchema('CreateSignUpOptionsProblem', ['email-code-rejected'])
const accountExistsProblemSchema = createProblemSchema('AccountExistsProblem', ['account-exists'])
const signUpProblemSchema = createProblemSchema('SignUpProblem', ['passkey-rejected'])

@Controller('sign-up')
@UseGuards(ThrottlerGuard)
@ApiTags('auth')
@publicRoute()
class SignUpController {

  public constructor(private readonly signUpService: SignUpService) {
    // Dependencies are parameter properties.
  }

  @Post()
  @ApiOperation({ operationId: 'signUp', security: [], summary: 'Create an account with its first passkey, and open a session' })
  @ApiResponse({ description: 'Created', standardSchema: sessionTokensSchema, status: HttpStatus.CREATED })
  @ApiResponse({ standardSchema: signUpProblemSchema, status: HttpStatus.FORBIDDEN })
  @ApiResponse({ standardSchema: accountExistsProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: sessionTokensSchema })
  public async create(@Body({ schema: signUpSchema }) input: SignUp) {
    return this.signUpService.signUp(input)
  }

  @Post('passkey-options')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: 'createSignUpOptions', security: [{}, { bearer: [] }], summary: 'Exchange the code sent to an address for the options to create a passkey. With the session of a guest, the account keeps their data' })
  @ApiResponse({ standardSchema: passkeyCreationOptionsSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @ApiResponse({ standardSchema: createSignUpOptionsProblemSchema, status: HttpStatus.FORBIDDEN })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @optionalSession()
  @SerializeOptions({ schema: passkeyCreationOptionsSchema })
  public async createOptions(@Body({ schema: signUpOptionsRequestSchema }) input: SignUpOptionsRequest, @currentPrincipal() principal: SessionPrincipal | undefined) {
    return this.signUpService.createOptions(input, principal)
  }

  @Post('email-code')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ operationId: 'sendSignUpCode', security: [], summary: 'Send a code to an address, to create an account. An address with an account receives an email that says so' })
  @ApiResponse({ description: 'Sent, with or without an account', status: HttpStatus.ACCEPTED })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @ApiResponse({ standardSchema: sendSignUpCodeProblemSchema, status: HttpStatus.TOO_MANY_REQUESTS })
  public async sendCode(@Body({ schema: emailCodeRequestSchema }) { email }: EmailCodeRequest) {
    await this.signUpService.sendCode(email)
  }

}

export { SignUpController }
