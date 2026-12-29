import { useLingui } from '@lingui/react/macro'

import { askSignIn, useSessionState } from './session'

import type { EmptyStateProps } from '@food/design-system'

/** The invitation to sign in that replaces an error, once the API refused a request for lack of a session. */
export const useSignInPrompt = (): EmptyStateProps | undefined => {
  const { session, signInRequest } = useSessionState()
  const { t } = useLingui()

  if (session !== undefined || signInRequest === 'none') {
    return undefined
  }

  return {
    action: { label: t`Se connecter ou créer un compte`, onPress: askSignIn },
    icon: 'user',
    message: t`Connectez-vous pour retrouver vos recettes, votre planning, vos courses et votre stock sur tous vos appareils.`,
    title: t`Retrouvez votre cuisine partout`,
  }
}
