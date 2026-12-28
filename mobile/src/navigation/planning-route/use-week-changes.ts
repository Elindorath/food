import { usePlanningChanges } from '@/services/api/use-planning-changes'
import { usePlanningFilling } from '@/services/api/use-planning-filling'

import { usePlanningChangeError } from './use-planning-change-error'

/** The changes of single meals and the filling of the empty slots, with the message of the last one the API refused. */
export const useWeekChanges = () => {
  const changes = usePlanningChanges()
  const filling = usePlanningFilling()

  return {
    changes,
    error: usePlanningChangeError(changes.error ?? filling.error),
    filling,
    dismissError: () => {
      changes.dismissError()
      filling.dismissError()
    },
  }
}
