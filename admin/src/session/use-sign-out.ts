import { useMutation, useQueryClient } from '@tanstack/react-query'

import { deleteCurrentSession } from '@/api/gen/clients/deleteCurrentSession'

import { setSession } from './session'

/** Closes the session on the API, then forgets it with everything that was read. */
export const useSignOut = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      await deleteCurrentSession()
    },
    // The page forgets the session in any case.
    onSettled: () => {
      setSession(undefined)
      queryClient.clear()
    },
  })
}
