import { useMutation, useQueryClient } from '@tanstack/react-query'

import { deleteUser } from '@/api/gen/clients/deleteUser'
import { deleteUserSessions } from '@/api/gen/clients/deleteUserSessions'
import { keys } from '@/api/keys'

import type { AdminUser } from '@/api/gen/types/AdminUser'

/** What an administrator does with an account. */
export const useUserActions = () => {
  const queryClient = useQueryClient()

  const signOut = useMutation({
    mutationFn: async ({ id }: AdminUser) => {
      await deleteUserSessions({ path: { id } })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.users })
    },
  })

  const removal = useMutation({
    mutationFn: async ({ id }: AdminUser) => {
      await deleteUser({ path: { id } })
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.users }),
        queryClient.invalidateQueries({ queryKey: keys.recipes }),
        queryClient.invalidateQueries({ queryKey: keys.summary }),
      ])
    },
  })

  return { removal, signOut }
}
