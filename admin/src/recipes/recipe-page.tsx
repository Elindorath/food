import { ConfirmButton } from '@/components/confirm-button'
import { EditActions } from '@/components/edit-actions'
import { Loading } from '@/components/loading'
import { Notice } from '@/components/notice'
import { routeOf } from '@/routing/use-route'
import { messageOf } from '@/utils/message-of'

import { RecipeForm } from './recipe-form'
import { useRecipe } from './use-recipe'

type RecipePageProperties = { readonly id: string; }

const RecipePage = ({ id }: RecipePageProperties) => {
  const { query, removal, update } = useRecipe(id)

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

  const { draft, etag, recipe } = query.data

  return (
    <>
      <a href={routeOf('recipes')}>
        {'← Recettes'}
      </a>
      <div className="title">
        <h1>
          {recipe.title}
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
          title="Supprimer cette recette ?"
        >
          {'Elle disparaît de l’application pour tout le monde, avec sa photo. Cette interface ne permet pas de la rétablir.'}
        </ConfirmButton>
      </div>
      {
        removal.error !== null && (
          <Notice tone="error">
            {messageOf(removal.error)}
          </Notice>
        )
      }
      {recipe.photoUrl !== null && <img alt="" className="photo" src={`/api${recipe.photoUrl}`} />}
      <RecipeForm
        initial={draft}
        key={etag}
        onSubmit={
          (patch) => {
            update.mutate({ etag, patch })
          }
        }
        recipe={recipe}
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

export { RecipePage }
