import { HttpException, HttpStatus } from '@nestjs/common'
import * as z from 'zod'

const PROBLEM_MEDIA_TYPE = 'application/problem+json'
const MAX_VALIDATION_ERRORS = 20

// Problem types of the API: `type` is `/problems/<code>` and `title` is fixed per type.
const problemTypes = {
  'account-exists': { status: HttpStatus.CONFLICT, title: 'Account already exists for this address' },
  'account-required': { status: HttpStatus.CONFLICT, title: 'Only an account can be signed out' },
  'administrator-required': { status: HttpStatus.FORBIDDEN, title: 'Only an administrator can do this' },
  'authentication-required': { status: HttpStatus.UNAUTHORIZED, title: 'Valid access token required' },
  'cursor-expired': { status: HttpStatus.GONE, title: 'Change cursor expired' },
  'email-code-rejected': { status: HttpStatus.FORBIDDEN, title: 'Email code wrong, expired or already used' },
  'id-conflict': { status: HttpStatus.CONFLICT, title: 'Identifier already in use' },
  'ingredient-in-use': { status: HttpStatus.CONFLICT, title: 'Ingredient used by a recipe, a stock or a shopping list' },
  'ingredient-name-taken': { status: HttpStatus.CONFLICT, title: 'Another ingredient has this name' },
  'own-account': { status: HttpStatus.CONFLICT, title: 'An administrator cannot delete their own account here' },
  'passkey-rejected': { status: HttpStatus.FORBIDDEN, title: 'Passkey response refused' },
  'recipe-author-required': { status: HttpStatus.FORBIDDEN, title: 'Only the recipe author can do this' },
  'too-many-email-codes': { status: HttpStatus.TOO_MANY_REQUESTS, title: 'Too many codes sent to this address' },
  'validation-failed': { status: HttpStatus.UNPROCESSABLE_ENTITY, title: 'Request validation failed' },
} as const satisfies { [code: string]: { status: HttpStatus; title: string; }; }

type ProblemCode = keyof typeof problemTypes

const problemMembers = {
  detail: z.string().optional(),
  status: z.int(),
  title: z.string(),
  type: z.string(),
}

const validationErrorSchema = z.object({
  detail: z.string(),
  parameter: z.string().optional(),
  pointer: z.string().optional(),
})

type ValidationError = z.output<typeof validationErrorSchema>

const validationProblemSchema = z.object({
  ...problemMembers,
  code: z.literal('validation-failed'),
  errors: z.array(validationErrorSchema),
}).meta({ id: 'ValidationProblem' })

// Problems a route returns. The `code` enum is open: a new code is an additive change.
const createProblemSchema = <const Codes extends [ProblemCode, ...ProblemCode[]]>(id: string, codes: Codes) => {
  return z.object({ ...problemMembers, code: z.union([z.enum(codes), z.string()]) }).meta({ id })
}

const authenticationProblemSchema = createProblemSchema('AuthenticationProblem', ['authentication-required'])

class ProblemException extends HttpException {

  public constructor(
    public readonly code: ProblemCode,
    public readonly members: { detail?: string; errors?: ValidationError[]; } = {},
  ) {
    super(code, problemTypes[code].status)
  }

  public toProblem() {
    const { status, title } = problemTypes[this.code]

    return { code: this.code, status, title, type: `/problems/${this.code}`, ...this.members }
  }

}

export { authenticationProblemSchema, createProblemSchema, MAX_VALIDATION_ERRORS, PROBLEM_MEDIA_TYPE, ProblemException, validationProblemSchema }
export type { ProblemCode, ValidationError }
