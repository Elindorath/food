import * as z from 'zod'

import { instantSchema } from '../common/zod/instant-schema.ts'

const MAX_EMAIL_LENGTH = 254
const MAX_NAME_LENGTH = 100
const MAX_TOKEN_LENGTH = 200
const MAX_TRANSPORT_LENGTH = 50
const MAX_TRANSPORTS = 20
const MAX_CREDENTIAL_LENGTH = 65_536

// An address is compared and stored in lower case.
const emailSchema = z.email().max(MAX_EMAIL_LENGTH)
  .transform((email) => {
    return email.toLowerCase()
  })
const nameSchema = z.string().trim()
  .min(1)
  .max(MAX_NAME_LENGTH)
const codeSchema = z.string().regex(/^\d{6}$/u)
const base64urlSchema = z.base64url().min(1)
  .max(MAX_CREDENTIAL_LENGTH)

const credentialTypeSchema = z.literal('public-key')

const emailCodeRequestSchema = z.strictObject({ email: emailSchema }).meta({ id: 'EmailCodeRequest' })
const signUpOptionsRequestSchema = z.strictObject({ name: nameSchema, code: codeSchema, email: emailSchema }).meta({ id: 'SignUpOptionsRequest' })
const recoveryOptionsRequestSchema = z.strictObject({ code: codeSchema, email: emailSchema }).meta({ id: 'AccountRecoveryOptionsRequest' })

// The responses a device gives. Not strict: WebAuthn adds members over time, and those unknown here are left out.
const credentialMembers = {
  id: base64urlSchema,
  rawId: base64urlSchema,
  clientExtensionResults: z.looseObject({}).default({}),
  type: credentialTypeSchema,
}

const passkeyRegistrationSchema = z.object({
  ...credentialMembers,
  response: z.object({
    attestationObject: base64urlSchema,
    clientDataJSON: base64urlSchema,
    // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A bound, not a fixed length.
    transports: z.array(z.string().max(MAX_TRANSPORT_LENGTH)).max(MAX_TRANSPORTS)
      .default([]),
  }),
}).meta({ id: 'PasskeyRegistration' })

const passkeyAuthenticationSchema = z.object({
  ...credentialMembers,
  response: z.object({
    authenticatorData: base64urlSchema,
    clientDataJSON: base64urlSchema,
    signature: base64urlSchema,
  }),
}).meta({ id: 'PasskeyAuthentication' })

const signUpSchema = z.strictObject({ name: nameSchema, credential: passkeyRegistrationSchema, email: emailSchema }).meta({ id: 'SignUp' })
const accountRecoverySchema = z.strictObject({ credential: passkeyRegistrationSchema }).meta({ id: 'AccountRecovery' })
const createSessionSchema = z.strictObject({ credential: passkeyAuthenticationSchema }).meta({ id: 'CreateSession' })
const refreshSessionSchema = z.strictObject({
  refreshToken: z.string().min(1)
    .max(MAX_TOKEN_LENGTH),
}).meta({ id: 'RefreshSession' })

const credentialDescriptorSchema = z.object({ id: z.string(), transports: z.array(z.string()).optional(), type: credentialTypeSchema })

// `PublicKeyCredentialCreationOptionsJSON` of WebAuthn, given as it is to the device.
const passkeyCreationOptionsSchema = z.object({
  attestation: z.string(),
  authenticatorSelection: z.object({ requireResidentKey: z.boolean(), residentKey: z.string(), userVerification: z.string() }),
  challenge: z.string(),
  excludeCredentials: z.array(credentialDescriptorSchema),
  // eslint-disable-next-line unicorn/name-replacements -- WebAuthn member.
  pubKeyCredParams: z.array(z.object({ alg: z.int(), type: credentialTypeSchema })),
  rp: z.object({ id: z.string(), name: z.string() }),
  timeout: z.int(),
  user: z.object({ displayName: z.string(), id: z.string(), name: z.string() }),
}).meta({ id: 'PasskeyCreationOptions' })

// `PublicKeyCredentialRequestOptionsJSON` of WebAuthn, given as it is to the device.
const passkeyRequestOptionsSchema = z.object({
  rpId: z.string(),
  challenge: z.string(),
  timeout: z.int(),
  userVerification: z.string(),
}).meta({ id: 'PasskeyRequestOptions' })

const sessionTokensSchema = z.object({
  userId: z.uuid(),
  accessToken: z.string(),
  accessTokenExpiresAt: instantSchema,
  // Whether the user has no account: nothing but these tokens reaches their data.
  isGuest: z.boolean(),
  refreshToken: z.string(),
}).meta({ id: 'SessionTokens' })

const passkeySchema = z.object({
  id: z.uuid(),
  createdAt: instantSchema,
  // Whether the device's password manager keeps a copy of it.
  isBackedUp: z.boolean(),
  lastUsedAt: instantSchema.nullable(),
}).meta({ id: 'Passkey' })

const passkeyListSchema = z.object({ items: z.array(passkeySchema) }).meta({ id: 'PasskeyList' })
const passkeyParametersSchema = z.object({ id: z.uuid() })

type AccountRecovery = z.output<typeof accountRecoverySchema>
type CreateSession = z.output<typeof createSessionSchema>
type EmailCodeRequest = z.output<typeof emailCodeRequestSchema>
type Passkey = z.output<typeof passkeySchema>
type PasskeyAuthentication = z.output<typeof passkeyAuthenticationSchema>
type PasskeyParameters = z.output<typeof passkeyParametersSchema>
type PasskeyRegistration = z.output<typeof passkeyRegistrationSchema>
type RecoveryOptionsRequest = z.output<typeof recoveryOptionsRequestSchema>
type RefreshSession = z.output<typeof refreshSessionSchema>
type SessionTokens = z.output<typeof sessionTokensSchema>
type SignUp = z.output<typeof signUpSchema>
type SignUpOptionsRequest = z.output<typeof signUpOptionsRequestSchema>

export {
  accountRecoverySchema,
  createSessionSchema,
  emailCodeRequestSchema,
  passkeyCreationOptionsSchema,
  passkeyListSchema,
  passkeyParametersSchema,
  passkeyRequestOptionsSchema,
  recoveryOptionsRequestSchema,
  refreshSessionSchema,
  sessionTokensSchema,
  signUpOptionsRequestSchema,
  signUpSchema,
}
export type {
  AccountRecovery,
  CreateSession,
  EmailCodeRequest,
  Passkey,
  PasskeyAuthentication,
  PasskeyParameters,
  PasskeyRegistration,
  RecoveryOptionsRequest,
  RefreshSession,
  SessionTokens,
  SignUp,
  SignUpOptionsRequest,
}
