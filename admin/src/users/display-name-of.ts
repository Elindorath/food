import type { AdminUser } from '@/api/gen/types/AdminUser'

/** How a list names an account; a guest has neither a name nor an address. */
export const displayNameOf = ({ name: username, email }: AdminUser) => {
  return username ?? email ?? 'Invité'
}
