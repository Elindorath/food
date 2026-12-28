import { useMutation, useQueryClient } from '@tanstack/react-query'

import { endSession } from '@/session/account-session'

import { deleteAccountMutationOptions } from './gen/hooks/useDeleteAccount'

/** Signs out, or deletes the account; both forget its data on the device. */
export const useAccountActions = () => {
  const queryClient = useQueryClient()
  const deletion = useMutation({
    ...deleteAccountMutationOptions(),
    onSuccess: () => {
      endSession(queryClient)
    },
  })

  return {
    deletionError: deletion.error,
    delete: () => {
      deletion.mutate()
    },
    dismissError: () => {
      deletion.reset()
    },
    signOut: () => {
      endSession(queryClient)
    },
  }
}
