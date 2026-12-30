import { ConfirmButton } from '@/components/confirm-button'
import { routeOf } from '@/routing/use-route'
import { formatDate, formatDateTime, formatNumber } from '@/utils/format'

import { displayNameOf } from './display-name-of'

import type { AdminUser } from '@/api/gen/types/AdminUser'

type UserRowProperties = {
  readonly isPending: boolean;
  readonly onRemove: (user: AdminUser) => void;
  readonly onSignOut: (user: AdminUser) => void;
  readonly user: AdminUser;
}

const UserRow = ({ isPending, onRemove, onSignOut, user }: UserRowProperties) => {
  const displayName = displayNameOf(user)

  return (
    <tr>
      <td>
        {displayName}
        {
          (user.email !== null && user.name !== null) && (
            <span className="hint block">
              {user.email}
            </span>
          )
        }
      </td>
      <td>
        {formatDate(user.createdAt)}
      </td>
      <td>
        {user.lastActiveAt === null ? '—' : formatDateTime(user.lastActiveAt)}
      </td>
      <td className="number">
        {
          user.recipeCount === 0
            ? '0'
            : (
                <a href={routeOf('recipes', new URLSearchParams({ authorId: user.id }))}>
                  {formatNumber(user.recipeCount)}
                </a>
              )
        }
      </td>
      <td>
        <div className="row-actions">
          {/* A guest has no way to sign in again */}
          {
            user.email !== null && (
              <ConfirmButton
                confirmLabel="Déconnecter"
                isPending={isPending}
                label="Déconnecter"
                onConfirm={
                  () => {
                    onSignOut(user)
                  }
                }
                title={`Déconnecter ${displayName} ?`}
              >
                {'Tous ses appareils seront déconnectés en quelques minutes. Sa passkey lui permettra de se reconnecter.'}
              </ConfirmButton>
            )
          }
          <ConfirmButton
            confirmLabel="Supprimer définitivement"
            isPending={isPending}
            label="Supprimer"
            onConfirm={
              () => {
                onRemove(user)
              }
            }
            title={`Supprimer ${displayName} ?`}
          >
            {'Son stock, son planning, ses courses et ses passkeys sont effacés, sans retour possible. Ses recettes et ses notes restent.'}
          </ConfirmButton>
        </div>
      </td>
    </tr>
  )
}

export { UserRow }
