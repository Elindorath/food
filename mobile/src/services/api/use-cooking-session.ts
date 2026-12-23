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

type OpenedSession = Pick<CookingSession, 'id' | 'recipeId' | 'servings'>

const NO_PROGRESS: CookingProgress = { ingredients: [], steps: [] }

/**
 * The cooking progress of the recipe, kept by the API: the first check opens a session, each change sends every check,
 * and finishing or starting over ends it. Finishing without any check opens a session first, to record that the recipe
 * was cooked. Writes are sent one after another and show at once; a failed one is not undone, since the next change sends
 * every check again. Checks made for another version of the recipe show none.
 * A session opens with `servings`, those of the recipe without them, and keeps them; `servings` are those of the session
 * shown.
 */
export const useCookingSession = (recipeId: string, versioned: VersionedRecipe | undefined, servings?: number) => {
  const sessionQuery = cookingSessionQueryOptions(recipeId)
  const stored = useQuery(sessionQuery).data ?? null
  const show = useShowSession(sessionQuery.queryKey)
  const writing = useSerialWriting(recipeId)
  const opening = useSessionOpening(recipeId)
  const version = versioned === undefined ? undefined : versionOfEtag(versioned.etag)

  return {
    dismissError: writing.reset,
    error: writing.error,
    ...shownSession(stored, versioned),

    /** Sends nothing when the API never stored the session. */
    abandon: () => {
      if (stored === null) {
        return
      }

      void show(null)
      writing.mutate(async () => {
        return opening.isPending(stored.id) ? undefined : cookingSessionRequests.abandon(stored.id)
      })
    },
    change: (progress: CookingProgress) => {
      if (versioned === undefined || version === undefined) {
        return
      }

      const checks = toChecks(progress, versioned.recipe)
      const session = opening.sessionOf(stored, servings ?? versioned.recipe.servings)
      const changedAt = apiNow()

      void show({ abandonedAt: null, finishedAt: null, ...session, ...stored, ...checks, recipeVersion: version })
      writing.mutate(async () => {
        await opening.send(session)
        await cookingSessionRequests.setProgress(session.id, { ...checks, changedAt, recipeVersion: version })
      })
    },
    finish: () => {
      if (versioned === undefined) {
        return
      }

      const session = opening.sessionOf(stored, servings ?? versioned.recipe.servings)
      const changedAt = apiNow()

      void show(null)
      writing.mutate(async () => {
        await opening.send(session)
        await cookingSessionRequests.finish(session.id, changedAt)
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

/** The sessions opened here until the API stores them: a failed creation is sent again with the next write. */
const useSessionOpening = (recipeId: string) => {
  const unopened = useRef(new Set<string>()).current

  return {
    isPending: (id: string) => {
      return unopened.has(id)
    },

    /** Sends the creation of the session, unless the API stores it already. */
    send: async (session: OpenedSession) => {
      if (!unopened.has(session.id)) {
        return
      }

      await cookingSessionRequests.open(session)
      unopened.delete(session.id)
    },

    /** The session in progress, or a new one for `servings`. */
    sessionOf: (stored: CookingSession | null, servings: number): OpenedSession => {
      if (stored !== null) {
        return { id: stored.id, recipeId, servings: stored.servings }
      }

      const session = { id: generateId(), recipeId, servings }

      unopened.add(session.id)

      return session
    },
  }
}

/** Shows the session at once, once a read under way is cancelled: it would bring the session back as it was. */
const useShowSession = (queryKey: ReturnType<typeof cookingSessionQueryOptions>['queryKey']) => {
  const queryClient = useQueryClient()

  return async (next: CookingSession | null) => {
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, next)
  }
}
