import { useLingui } from '@lingui/react/macro'

import { isRetryable } from '@/services/api/is-retryable'

/** The message of a change of the planning the API refused, or undefined. */
const usePlanningChangeError = (error: Error | null) => {
  const { t } = useLingui()

  if (error === null) {
    return undefined
  }

  return isRetryable(error) ? t`Le planning n'a pas pu être modifié. Vérifiez la connexion et réessayez.` : t`Le planning n'a pas pu être modifié.`
}

export { usePlanningChangeError }
