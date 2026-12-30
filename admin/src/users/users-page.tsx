import { listUsers } from '@/api/gen/clients/listUsers'
import { keys } from '@/api/keys'
import { usePages } from '@/api/use-pages'
import { SelectField, TextField } from '@/components/fields'
import { Notice } from '@/components/notice'
import { PagedTable } from '@/components/paged-table'
import { useFilters } from '@/routing/use-filters'
import { messageOf } from '@/utils/message-of'
import { useDebounced } from '@/utils/use-debounced'

import { displayNameOf } from './display-name-of'
import { UserRow } from './user-row'
import { useUserActions } from './use-user-actions'

const GUEST = 'GUEST'

const UsersPage = () => {
  const filters = useFilters('users')
  const { removal, signOut } = useUserActions()
  const q = useDebounced(filters.read('q').trim())
  const isGuests = filters.read('kind') === GUEST
  const kind = isGuests ? GUEST : 'ACCOUNT'
  const error = signOut.error ?? removal.error

  const query = usePages([...keys.users, { kind, q }], async (page, signal) => {
    return listUsers({ query: { ...page, kind, ...(q !== '' && { q }) }, signal }).unwrap()
  })

  return (
    <>
      <h1>
        {'Comptes'}
      </h1>
      <div className="filters">
        <SelectField
          label="Afficher"
          onChange={
            (value) => {
              filters.change('kind', value)
            }
          }
          options={[{ label: 'Comptes', value: '' }, { label: 'Invités sans compte', value: GUEST }]}
          value={isGuests ? GUEST : ''}
        />
        <TextField
          inputMode="search"
          label="Rechercher"
          onChange={
            (value) => {
              filters.change('q', value)
            }
          }
          placeholder="Nom ou adresse e-mail"
          value={filters.read('q')}
        />
      </div>
      {
        error !== null && (
          <Notice tone="error">
            {messageOf(error)}
          </Notice>
        )
      }
      {
        (error === null && signOut.isSuccess) && (
          <Notice tone="success">
            {`${displayNameOf(signOut.variables)} : tous ses appareils sont déconnectés.`}
          </Notice>
        )
      }
      <PagedTable
        columns={['Compte', 'Créé le', 'Dernière activité', 'Recettes', 'Actions']}
        emptyText="Aucun compte ne correspond."
        query={query}
        renderRow={
          (user) => {
            return (
              <UserRow
                isPending={signOut.isPending || removal.isPending}
                key={user.id}
                onRemove={
                  (removedUser) => {
                    signOut.reset()
                    removal.mutate(removedUser)
                  }
                }
                onSignOut={
                  (signedOutUser) => {
                    removal.reset()
                    signOut.mutate(signedOutUser)
                  }
                }
                user={user}
              />
            )
          }
        }
      />
    </>
  )
}

export { UsersPage }
