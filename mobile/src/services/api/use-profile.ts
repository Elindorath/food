import { useQuery } from '@tanstack/react-query'

import { useIsSignedIn, useSessionState } from '@/session/session'

import { getCurrentUserQueryOptions } from './gen/hooks/useGetCurrentUser'

import type { CurrentUser } from './gen/types/CurrentUser'

const MAX_INITIALS = 2

/** The signed-in user; undefined without an account, or until `GET /me` answers. */
export const useProfile = () => {
  const { session } = useSessionState()
  const isSignedIn = useIsSignedIn()
  const { data: user } = useQuery({ ...getCurrentUserQueryOptions(), enabled: isSignedIn, staleTime: Number.POSITIVE_INFINITY })

  if (!isSignedIn) {
    return undefined
  }

  return user?.id === session?.userId ? profileOf(user) : undefined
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

/** The profile of an account; undefined for what was read as a guest, before the account was created. */
const profileOf = ({ name, email }: Partial<CurrentUser> = {}) => {
  const hasAccount = typeof name === 'string' && typeof email === 'string'

  return hasAccount ? { name, email, initials: initialsOf(name) } : undefined
}
