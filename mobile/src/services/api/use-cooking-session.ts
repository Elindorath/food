import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'

import { apiNow } from './api-now'
import { cookingSessionQueryOptions } from './cooking-session-query'
import { cookingSessionRequests } from './cooking-session-requests'
import { generateId } from './generate-id'
import { toChecks, toCookingProgress, versionOfEtag } from './to-cooking-progress'

import type { CookingProgress } from '@/screens/recipe-detail-screen/recipe-detail-screen'

import type { CookingSession } from './gen/types/CookingSession'
import type { VersionedRecipe } from './versioned-recipe'

const NO_PROGRESS: CookingProgress = { ingredients: [], steps: [] }

/**
 * The cooking progress of the recipe, kept by the API: the first check opens a session, each change sends every check,
 * and finishing or starting over ends it. Writes are sent one after another and show at once; a failed one is not
 * undone, since the next change sends every check again. Checks made for another version of the recipe show none.
 * A session opens with `servings`, those of the recipe without them, and keeps them; `servings` are those of the session
 * shown.
 */
export const useCookingSession = (recipeId: string, versioned: VersionedRecipe | undefined, servings?: number) => {
  const sessionQuery = cookingSessionQueryOptions(recipeId)
  const stored = useQuery(sessionQuery).data ?? null
  const show = useShowSession(sessionQuery.queryKey)
  const writing = useSerialWriting(recipeId)
  // Sessions opened here until the API stores them: a failed creation is sent again with the next change.
  const unopened = useRef(new Set<string>()).current
  const version = versioned === undefined ? undefined : versionOfEtag(versioned.etag)

  /** Ends the session in progress, if any: the request is skipped when the API never stored it. */
  const end = (send: (id: string) => Promise<unknown>) => {
    if (stored === null) {
      return
    }

    void show(null)
    writing.mutate(async () => {
      return unopened.has(stored.id) ? undefined : send(stored.id)
    })
  }

  return {
    dismissError: writing.reset,
    error: writing.error,
    ...shownSession(stored, versioned),
    abandon: () => {
      end(cookingSessionRequests.abandon)
    },
    change: (progress: CookingProgress) => {
      if (versioned === undefined || version === undefined) {
        return
      }

      const checks = toChecks(progress, versioned.recipe)
      const session = { id: stored?.id ?? generateId(), recipeId, servings: stored?.servings ?? servings ?? versioned.recipe.servings }
      const changedAt = apiNow()

      if (stored === null) {
        unopened.add(session.id)
      }

      void show({ abandonedAt: null, finishedAt: null, ...session, ...stored, ...checks, recipeVersion: version })
      writing.mutate(async () => {
        if (unopened.has(session.id)) {
          await cookingSessionRequests.open(session)
          unopened.delete(session.id)
        }

        await cookingSessionRequests.setProgress(session.id, { ...checks, changedAt, recipeVersion: version })
      })
    },
    finish: () => {
      const changedAt = apiNow()

      end(async (id) => {
        return cookingSessionRequests.finish(id, changedAt)
      })
    },
  }
}

/** The progress and the servings of the session, if made for the version of the recipe shown. */
const shownSession = (stored: CookingSession | null, versioned: VersionedRecipe | undefined) => {
  return (stored !== null && versioned !== undefined && stored.recipeVersion === versionOfEtag(versioned.etag))
    ? { progress: toCookingProgress(stored, versioned.recipe), servings: stored.servings }
    : { progress: NO_PROGRESS, servings: undefined }
}

/** Writes of the session, sent one after another. */
const useSerialWriting = (recipeId: string) => {
  return useMutation({
    mutationFn: async (send: () => Promise<unknown>) => {
      await send()
    },
    scope: { id: `cooking-session:${recipeId}` },
  })
}

/** Shows the session at once, once a read under way is cancelled: it would bring the session back as it was. */
const useShowSession = (queryKey: ReturnType<typeof cookingSessionQueryOptions>['queryKey']) => {
  const queryClient = useQueryClient()

  return async (next: CookingSession | null) => {
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, next)
  }
}
