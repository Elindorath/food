import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { mealLabel } from '@/components/planning/planning'
import { isRetryable } from '@/services/api/is-retryable'
import { usePlanningChanges } from '@/services/api/use-planning-changes'
import { formatWeekday } from '@/utils/formatters'

import type { I18n } from '@lingui/core'

import type { ScreenToast } from '@/components/floating-toast'
import type { Slot } from '@/components/planning/planning'

/** Plans the recipe, then tells how it went in a Toast whose « Voir » calls onShowWeek with the planned day. */
export const useRecipePlanning = (recipeId: string, onShowWeek: (date: Temporal.PlainDate) => void) => {
  const { i18n, t } = useLingui()
  const planning = usePlanningChanges()
  const [planned, setPlanned] = useState<Slot>()

  const toast = (): ScreenToast | undefined => {
    if (planning.error !== null) {
      return {
        message: isRetryable(planning.error)
          ? t`La recette n'a pas pu être planifiée. Vérifiez la connexion et réessayez.`
          : t`La recette n'a pas pu être planifiée.`,
        variant: 'error',
      }
    }

    if (planned === undefined) {
      return undefined
    }

    const slot = formatPlannedSlot(i18n, planned)

    return {
      action: {
        label: t`Voir`,
        onPress: () => {
          onShowWeek(planned.date)
        },
      },
      message: t`Ajoutée au planning : ${slot}`,
      variant: 'success',
    }
  }

  return {
    toast: toast(),
    dismissToast: () => {
      planning.dismissError()
      setPlanned(undefined)
    },
    plan: (slot: Slot, servings: number) => {
      planning.plan({ recipeId, ...slot, servings }, () => {
        setPlanned(slot)
      })
    },
  }
}

/** @returns e.g. « vendredi 13, soir » */
const formatPlannedSlot = (i18n: I18n, { date, meal }: Slot) => {
  return `${formatWeekday(i18n, date)}, ${mealLabel(i18n, meal).toLocaleLowerCase(i18n.locale)}`
}
