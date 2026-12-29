import { useQuery } from '@tanstack/react-query'

import { useSessionState } from '@/session/session'

import { getCurrentUserQueryOptions } from './gen/hooks/useGetCurrentUser'

/** Whether the caller, a guest included, wrote the recipe of `authorId`. */
export const useIsAuthor = (authorId: string | undefined) => {
  const { session } = useSessionState()
  // In development, the API also answers without a session, for the development user.
  const { data: developmentUser } = useQuery({ ...getCurrentUserQueryOptions(), enabled: session === undefined, staleTime: Number.POSITIVE_INFINITY })
  const userId = session === undefined ? developmentUser?.id : session.userId

  return userId !== undefined && userId === authorId
}
