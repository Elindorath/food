import { useMutation, useQueryClient } from '@tanstack/react-query'

import { apiNow } from './api-now'
import { createMealPlanEntryMutationOptions } from './gen/hooks/useCreateMealPlanEntry'
import { deleteMealPlanEntryMutationOptions } from './gen/hooks/useDeleteMealPlanEntry'
import { updateMealPlanEntryMutationOptions } from './gen/hooks/useUpdateMealPlanEntry'
import { generateId } from './generate-id'
import { refreshShoppingLists } from './shopping-lists'
import { toMealSlot } from './to-planned-meal'
import { planningWeeksKey } from './use-planning-week'

import type { QueryClient } from '@tanstack/react-query'

import type { Meal, PlannedMealChange } from '@/components/planning/planning'

import type { MealPlanEntry } from './gen/types/MealPlanEntry'
import type { MealPlanEntryPatch } from './gen/types/MealPlanEntryPatch'

type NewMeal = {
  date: Temporal.PlainDate;
  meal: Meal;
  recipeId: string;
  servings: number;
}

type WeekSnapshot = Array<[readonly unknown[], MealPlanEntry[] | undefined]>

const editEntry = (entries: MealPlanEntry[], { body, path }: { body: MealPlanEntryPatch; path: { id: string; }; }) => {
  return entries.map((entry) => {
    return entry.id === path.id
      ? { ...entry, date: body.date ?? entry.date, servings: body.servings ?? entry.servings, slot: body.slot ?? entry.slot }
      : entry
  })
}

/** Shows `edit` on every loaded week as soon as it is sent, puts the weeks back if the API refuses it, then refreshes them. */
const optimisticWeeks = <Variables>(queryClient: QueryClient, edit: (entries: MealPlanEntry[], variables: Variables) => MealPlanEntry[]) => {
  return {
    onError: (_error: Error, _variables: Variables, snapshot: WeekSnapshot | undefined) => {
      if (snapshot === undefined) {
        return
      }

      for (const [queryKey, entries] of snapshot) {
        queryClient.setQueryData(queryKey, entries)
      }
    },
    onMutate: async (variables: Variables): Promise<WeekSnapshot> => {
      await queryClient.cancelQueries({ queryKey: planningWeeksKey })

      const snapshot = queryClient.getQueriesData<MealPlanEntry[]>({ queryKey: planningWeeksKey })

      queryClient.setQueriesData<MealPlanEntry[]>({ queryKey: planningWeeksKey }, (entries) => {
        return entries && edit(entries, variables)
      })

      return snapshot
    },
    onSettled: async () => {
      await refreshPlanned(queryClient)
    },
  }
}

/** The weeks of the planning, and the shopping lists that the planned meals make. */
const refreshPlanned = async (queryClient: QueryClient) => {
  await Promise.all([queryClient.invalidateQueries({ queryKey: planningWeeksKey }), refreshShoppingLists(queryClient)])
}

const removeEntry = (entries: MealPlanEntry[], { path }: { path: { id: string; }; }) => {
  return entries.filter((entry) => {
    return entry.id !== path.id
  })
}

/** `date` and `slot` are sent together: the API keeps one time for both. */
const toPatch = ({ date, meal, servings }: PlannedMealChange): MealPlanEntryPatch => {
  return {
    changedAt: apiNow(),
    servings,
    ...(date !== undefined && meal !== undefined && { date: date.toString(), slot: toMealSlot(meal) }),
  }
}

/** Plans, changes and removes meals; changes and removals show at once, and come back undone when the API refuses them. */
const usePlanningChanges = () => {
  const queryClient = useQueryClient()
  const creation = useMutation({
    ...createMealPlanEntryMutationOptions(),
    onSettled: async () => {
      await refreshPlanned(queryClient)
    },
  })
  const update = useMutation({ ...updateMealPlanEntryMutationOptions<WeekSnapshot>(), ...optimisticWeeks(queryClient, editEntry) })
  const deletion = useMutation({ ...deleteMealPlanEntryMutationOptions<WeekSnapshot>(), ...optimisticWeeks(queryClient, removeEntry) })

  return {
    error: creation.error ?? update.error ?? deletion.error,
    change: (id: string, change: PlannedMealChange, onChanged?: () => void) => {
      update.mutate({ body: toPatch(change), path: { id } }, { onSuccess: onChanged })
    },
    dismissError: () => {
      creation.reset()
      update.reset()
      deletion.reset()
    },

    /** A meal removed then planned again is a new meal: a removal stays final. */
    plan: ({ recipeId, date, meal, servings }: NewMeal, onPlanned?: () => void) => {
      creation.mutate(
        { body: { id: generateId(), recipeId, date: date.toString(), servings, slot: toMealSlot(meal) } },
        { onSuccess: onPlanned },
      )
    },
    remove: (id: string) => {
      deletion.mutate({ path: { id } })
    },
  }
}

export { refreshPlanned, usePlanningChanges }
