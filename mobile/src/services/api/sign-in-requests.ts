import { createPasskey, getPasskey } from '../passkeys/passkeys'

import { createRecoveryOptions } from './gen/clients/createRecoveryOptions'
import { createSession } from './gen/clients/createSession'
import { createSessionOptions } from './gen/clients/createSessionOptions'
import { createSignUpOptions } from './gen/clients/createSignUpOptions'
import { recoverAccount } from './gen/clients/recoverAccount'
import { sendRecoveryCode } from './gen/clients/sendRecoveryCode'
import { sendSignUpCode } from './gen/clients/sendSignUpCode'
import { signUp } from './gen/clients/signUp'

import type { PasskeyCreationOptions } from './gen/types/PasskeyCreationOptions'

/** What the code sent to `email` is for: a new account, or a new passkey on an existing one. */
type EmailProof = { email: string; flow: 'recovery'; } | { email: string; flow: 'signUp'; name: string; }

const askCreationOptions = async (proof: EmailProof, code: string) => {
  return proof.flow === 'signUp'
    ? createSignUpOptions({ body: { name: proof.name, code, email: proof.email } }).unwrap()
    : createRecoveryOptions({ body: { code, email: proof.email } }).unwrap()
}

/** Creates the passkey on the device, then opens a session with it. */
const register = async (proof: EmailProof, options: PasskeyCreationOptions) => {
  const credential = await createPasskey(options)

  return proof.flow === 'signUp'
    ? signUp({ body: { name: proof.name, credential, email: proof.email } }).unwrap()
    : recoverAccount({ body: { credential } }).unwrap()
}

const sendCode = async ({ email, flow }: Pick<EmailProof, 'email' | 'flow'>) => {
  await (flow === 'signUp' ? sendSignUpCode({ body: { email } }).unwrap() : sendRecoveryCode({ body: { email } }).unwrap())
}

/** Opens a session with a passkey of the device. */
const signIn = async () => {
  const credential = await getPasskey(await createSessionOptions().unwrap())

  return createSession({ body: { credential } }).unwrap()
}

export { askCreationOptions, register, sendCode, signIn }
export type { EmailProof }
