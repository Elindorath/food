import { createSession } from '@/api/gen/clients/createSession'
import { createSessionOptions } from '@/api/gen/clients/createSessionOptions'

import { setSession } from './session'

import type { PasskeyAuthentication } from '@/api/gen/types/PasskeyAuthentication'

/** Asks for a passkey of the app, which the domain shares, and opens a session with it. */
export const signIn = async () => {
  const options = await createSessionOptions().unwrap()
  const credential = await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options) })

  if (!(credential instanceof PublicKeyCredential)) {
    throw new TypeError('The browser gave no passkey')
  }

  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The browser answers the type of credential asked for
  const answer = credential.toJSON() as PasskeyAuthentication

  setSession(await createSession({ body: { credential: answer } }).unwrap())
}
