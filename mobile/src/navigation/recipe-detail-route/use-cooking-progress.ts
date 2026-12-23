import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { isRetryable } from '@/services/api/is-retryable'
import { useCookingSession } from '@/services/api/use-cooking-session'

import type { ScreenToast } from '@/components/floating-toast'
import type { VersionedRecipe } from '@/services/api/versioned-recipe'

/**
 * The mode of the detail, and the cooking progress the API keeps across visits, in a session opened with `servings`;
 * a failed write ends in a Toast.
 */
export const useCookingProgress = (recipeId: string, versioned: VersionedRecipe | undefined, servings: number | undefined) => {
  const { t } = useLingui()
  const [mode, setMode] = useState<'consultation' | 'cooking'>('consultation')
  const session = useCookingSession(recipeId, versioned, servings)
  const toast: ScreenToast | undefined = session.error === null
    ? undefined
    : {
        message: isRetryable(session.error)
          ? t`La progression n'a pas pu être enregistrée. Vérifiez la connexion.`
          : t`La progression n'a pas pu être enregistrée.`,
        variant: 'error',
      }

  return {
    change: session.change,
    dismissError: session.dismissError,
    mode,
    progress: session.progress,
    restart: session.abandon,
    servings: session.servings,
    toast,
    exit: () => {
      setMode('consultation')
    },
    finish: () => {
      setMode('consultation')
      session.finish()
    },
    start: () => {
      setMode('cooking')
    },
  }
}
