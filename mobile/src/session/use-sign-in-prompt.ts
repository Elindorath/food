import { useLingui } from '@lingui/react/macro'

import { askSignIn, useSessionState } from './session'

import type { EmptyStateProps } from '@food/design-system'

/** The invitation to sign in that replaces an error, once the session of an account has ended. */
export const useSignInPrompt = (): EmptyStateProps | undefined => {
  const { session, signInRequest } = useSessionState()
  const { t } = useLingui()

  if (session !== undefined || signInRequest === 'none') {
    return undefined
  }

  return {
    action: { label: t`Se reconnecter`, onPress: askSignIn },
    icon: 'user',
    message: t`Reconnectez-vous pour retrouver vos recettes, votre planning, vos courses et votre stock.`,
    title: t`Votre session a pris fin`,
  }
}
