import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { startSession } from '@/session/account-session'

import { PasskeyError } from '../passkeys/passkey-error'

import { askCreationOptions, register, sendCode, signIn } from './sign-in-requests'

import type { PasskeyCreationOptions } from './gen/types/PasskeyCreationOptions'
import type { EmailProof } from './sign-in-requests'

/** Emails a code. */
const useEmailCode = () => {
  return useMutation({ mutationFn: sendCode })
}

/** Exchanges the code for a passkey, and signs in with it. */
const usePasskeyRegistration = (proof: EmailProof) => {
  const queryClient = useQueryClient()
  // What the last code gave. A code works once: a passkey the user cancelled is asked for again without it.
  const [grant, setGrant] = useState<{ code: string; options: PasskeyCreationOptions; }>()

  return useMutation({
    mutationFn: async (code: string) => {
      const options = grant?.code === code ? grant.options : await askCreationOptions(proof, code)

      setGrant({ code, options })
      startSession(queryClient, await register(proof, options))
    },
    onError: (error) => {
      // The API takes the answer to these options once, even when it refuses it.
      if (!(error instanceof PasskeyError)) {
        setGrant(undefined)
      }
    },
  })
}

/** Signs in with a passkey of the device. */
const useSignIn = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      startSession(queryClient, await signIn())
    },
  })
}

export { useEmailCode, usePasskeyRegistration, useSignIn }
