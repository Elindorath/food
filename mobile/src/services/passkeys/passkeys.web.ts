import * as z from 'zod'

import type { PasskeyAuthentication } from '../api/gen/types/PasskeyAuthentication'
import type { PasskeyCreationOptions } from '../api/gen/types/PasskeyCreationOptions'
import type { PasskeyRegistration } from '../api/gen/types/PasskeyRegistration'
import type { PasskeyRequestOptions } from '../api/gen/types/PasskeyRequestOptions'

import { PasskeyError } from './passkey-error'

import type { PasskeyFailure } from './passkey-error'

// The names of the errors a browser throws.
const FAILURES: ReadonlyMap<string, PasskeyFailure> = new Map([
  ['InvalidStateError', 'duplicate'],
  ['NotAllowedError', 'refused'],
  ['NotSupportedError', 'unsupported'],
])

const namedSchema = z.object({ name: z.string() })

const createPasskey = async (options: PasskeyCreationOptions) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- WebAuthn's own options, whose values the contract types as strings
    const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(options as PublicKeyCredentialCreationOptionsJSON)

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The browser answers the type of credential asked for
    return toJson(await navigator.credentials.create({ publicKey })) as PasskeyRegistration
  } catch (error) {
    throw toPasskeyError(error)
  }
}

const getPasskey = async (options: PasskeyRequestOptions) => {
  try {
    const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(options)

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The browser answers the type of credential asked for
    return toJson(await navigator.credentials.get({ publicKey })) as PasskeyAuthentication
  } catch (error) {
    throw toPasskeyError(error)
  }
}

/** The JSON form of a passkey response, which the browser's own types leave open. */
const toJson = (credential: Credential | null) => {
  if (!(credential instanceof PublicKeyCredential)) {
    throw new TypeError('The browser gave no passkey')
  }

  return credential.toJSON() as unknown
}

const toPasskeyError = (thrown: unknown) => {
  // Not `Error.isError`: it is false for a `DOMException` in WebKit, hence in every browser of an iPhone.
  const code = namedSchema.safeParse(thrown).data?.name

  return new PasskeyError(FAILURES.get(code ?? '') ?? 'failed', { cause: thrown, code })
}

export { createPasskey, getPasskey }
