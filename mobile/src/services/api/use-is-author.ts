import { useQuery } from '@tanstack/react-query'

import { getCurrentUserQueryOptions } from './gen/hooks/useGetCurrentUser'

/** Whether the caller wrote the recipe of `authorId`; `false` until `GET /me` answers. */
export const useIsAuthor = (authorId: string | undefined) => {
  // The user of a session never changes.
  const { data: currentUser } = useQuery({ ...getCurrentUserQueryOptions(), staleTime: Number.POSITIVE_INFINITY })

  return currentUser !== undefined && currentUser.id === authorId
}
