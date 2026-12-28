import { useQuery } from '@tanstack/react-query'

import { useSessionState } from '@/session/session'

import { getCurrentUserQueryOptions } from './gen/hooks/useGetCurrentUser'

const MAX_INITIALS = 2

/** The signed-in user; undefined while signed out, or until `GET /me` answers. */
export const useProfile = () => {
  const { session } = useSessionState()
  const { data: user } = useQuery({ ...getCurrentUserQueryOptions(), enabled: session !== undefined, staleTime: Number.POSITIVE_INFINITY })

  // In development, the API also answers without a session, for the development user.
  return (session === undefined || user?.id !== session.userId) ? undefined : { name: user.name, email: user.email, initials: initialsOf(user.name) }
}

/** The first letters of the first two words of a name. */
const initialsOf = (name: string) => {
  return name.split(/\s+/u).filter(Boolean)
    .slice(0, MAX_INITIALS)
    .map((word) => {
      return word.replace(/^(?<initial>.).*$/u, '$<initial>').toLocaleUpperCase()
    })
    .join('')
}
