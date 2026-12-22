import { Dialog } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { PendingRecipe } from '@/components/recipe/pending-recipe'
import { toRecipeFormData } from '@/services/api/to-recipe-form-data'
import { useIngredientUnits } from '@/services/api/use-ingredient-names'
import { useVersionedRecipe } from '@/services/api/use-recipe-detail'
import { useRecipeUpdate } from '@/services/api/use-recipe-update'

import { RecipeForm } from './recipe-form'

import type { VersionedRecipe } from '@/services/api/versioned-recipe'

type RecipeEditionFormProps = RecipeEditionProps & {
  readonly ingredientNames: ReadonlyMap<string, string>;
  readonly versioned: VersionedRecipe;
}

type RecipeEditionProps = {
  readonly onClose: () => void;
  readonly recipeId: string;
}

/** The form opens once the recipe and the names of its ingredients are loaded. */
export const RecipeEdition = ({ recipeId, onClose }: RecipeEditionProps) => {
  const { t } = useLingui()
  const { ingredientNames, isNotFound, queries, versioned } = useVersionedRecipe(recipeId)

  if (versioned !== undefined && ingredientNames !== undefined) {
    return <RecipeEditionForm ingredientNames={ingredientNames} onClose={onClose} recipeId={recipeId} versioned={versioned} />
  }

  return (
    <PendingRecipe
      failedQueries={
        queries.filter((query) => {
          return query.isError
        })
      }
      header={{ leftActions: [{ icon: 'x', label: t`Fermer`, onPress: onClose }], title: t`Modifier la recette` }}
      isNotFound={isNotFound}
    />
  )
}

/** Patches the version the form opened at: a version read since is a conflict, not new values for the form. */
const RecipeEditionForm = ({ recipeId, ingredientNames, onClose, versioned }: RecipeEditionFormProps) => {
  const { t } = useLingui()
  // Read from the request of the names, already answered.
  const { data: ingredientUnits } = useIngredientUnits(ingredientNames.keys().toArray())
  const [opened] = useState(() => {
    return { etag: versioned.etag, initialValues: toRecipeFormData(versioned.recipe, ingredientNames, ingredientUnits) }
  })
  const recipeUpdate = useRecipeUpdate(recipeId, onClose)

  return (
    <>
      <RecipeForm
        initialValues={opened.initialValues}
        isSubmitting={recipeUpdate.isPending}
        onClose={onClose}
        onSubmit={
          (formData) => {
            recipeUpdate.update(formData, opened.etag)
          }
        }
        submitError={recipeUpdate.error}
      />
      <Dialog
        actions={
          [
            {
              label: t`Voir la dernière version`,
              variant: 'secondary',
              onPress: () => {
                void recipeUpdate.showLatest()
                onClose()
              },
            },
            { label: t`Garder ma version`, onPress: recipeUpdate.keepMine, variant: 'primary' },
          ]
        }
        message={t`Elle a changé depuis que vous l'avez ouverte.`}
        onDismiss={recipeUpdate.dismissConflict}
        title={t`Recette modifiée entre-temps`}
        visible={recipeUpdate.isConflict}
      />
    </>
  )
}
