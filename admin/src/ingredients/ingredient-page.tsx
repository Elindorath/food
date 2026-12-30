import { ConfirmButton } from '@/components/confirm-button'
import { EditActions } from '@/components/edit-actions'
import { Loading } from '@/components/loading'
import { Notice } from '@/components/notice'
import { routeOf } from '@/routing/use-route'
import { formatDateTime } from '@/utils/format'
import { messageOf } from '@/utils/message-of'

import { IngredientForm } from './ingredient-form'
import { useIngredient } from './use-ingredient'

type IngredientPageProperties = { readonly id: string; }

const IngredientPage = ({ id }: IngredientPageProperties) => {
  const { query, removal, update } = useIngredient(id)

  if (query.error !== null) {
    return (
      <Notice tone="error">
        {messageOf(query.error)}
      </Notice>
    )
  }

  if (query.data === undefined) {
    return <Loading />
  }

  const { etag, ingredient } = query.data

  return (
    <>
      <a href={routeOf('ingredients')}>
        {'← Ingrédients'}
      </a>
      <div className="title">
        <h1>
          {ingredient.name}
        </h1>
        <ConfirmButton
          confirmLabel="Supprimer"
          isPending={removal.isPending}
          label="Supprimer"
          onConfirm={
            () => {
              removal.mutate()
            }
          }
          title="Supprimer cet ingrédient ?"
        >
          {'La suppression est définitive. Un ingrédient encore utilisé par une recette, un stock ou une liste de courses est conservé.'}
        </ConfirmButton>
      </div>
      {
        removal.error !== null && (
          <Notice tone="error">
            {messageOf(removal.error)}
          </Notice>
        )
      }
      <p className="hint">
        {
          ingredient.curatedAt === null
            ? 'Dès que vous enregistrez, l’import des données ne modifie plus cette fiche.'
            : `Corrigé le ${formatDateTime(ingredient.curatedAt)} : l’import des données ne modifie plus cette fiche.`
        }
      </p>
      <IngredientForm
        ingredient={ingredient}
        key={etag}
        onSubmit={
          (patch) => {
            update.mutate({ etag, patch })
          }
        }
        renderActions={
          (isDisabled) => {
            return (
              <EditActions
                error={update.error}
                isDisabled={isDisabled}
                isPending={update.isPending}
                isSaved={update.isSuccess}
                onReload={
                  () => {
                    update.reset()
                    void query.refetch()
                  }
                }
              />
            )
          }
        }
      />
    </>
  )
}

export { IngredientPage }
