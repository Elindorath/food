import { Passkey } from 'react-native-passkey'
import * as z from 'zod'

import type { PasskeyAuthentication } from '../api/gen/types/PasskeyAuthentication'
import type { PasskeyCreationOptions } from '../api/gen/types/PasskeyCreationOptions'
import type { PasskeyRegistration } from '../api/gen/types/PasskeyRegistration'
import type { PasskeyRequestOptions } from '../api/gen/types/PasskeyRequestOptions'

import { PasskeyError } from './passkey-error'

import type { PasskeyCreateRequest, PasskeyGetRequest } from 'react-native-passkey'

import type { PasskeyFailure } from './passkey-error'

const CREDENTIAL_TYPE = 'public-key'

const FAILURES: ReadonlyMap<string, PasskeyFailure> = new Map([
  ['CredentialAlreadyExists', 'duplicate'],
  ['NoCreateOption', 'unsupported'],
  ['NotSupported', 'unsupported'],
  ['UserCancelled', 'cancelled'],
])

const refusalSchema = z.object({ error: z.string() })

/** What the device answers; the library throws plain objects, whose `error` is the code. */
const answerOf = async <Answer>(answer: Promise<Answer>) => {
  try {
    return await answer
  } catch (error) {
    throw toPasskeyError(error)
  }
}

/** Asks the device to create a passkey, with Face ID, Touch ID or its code. */
const createPasskey = async (options: PasskeyCreationOptions): Promise<PasskeyRegistration> => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- WebAuthn's own options, whose values the contract types as strings
  const { id, rawId, response } = await answerOf(Passkey.create(options as PasskeyCreateRequest))

  return {
    id,
    rawId,
    response: { attestationObject: response.attestationObject, clientDataJSON: response.clientDataJSON, transports: response.transports },
    type: CREDENTIAL_TYPE,
  }
}

/** Asks the device to sign in with one of its passkeys. */
const getPasskey = async (options: PasskeyRequestOptions): Promise<PasskeyAuthentication> => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- WebAuthn's own options, whose values the contract types as strings
  const { id, rawId = id, response } = await answerOf(Passkey.get(options as PasskeyGetRequest))

  return {
    id,
    rawId,
    response: { authenticatorData: response.authenticatorData, clientDataJSON: response.clientDataJSON, signature: response.signature },
    type: CREDENTIAL_TYPE,
  }
}

const toPasskeyError = (thrown: unknown) => {
  const code = refusalSchema.safeParse(thrown).data?.error

  return new PasskeyError(FAILURES.get(code ?? '') ?? 'failed', { cause: thrown, code })
}

export { createPasskey, getPasskey }
