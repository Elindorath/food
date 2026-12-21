import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { PendingRecipe } from '@/components/recipe/pending-recipe'
import { RecipeDetailScreen } from '@/screens/recipe-detail-screen/recipe-detail-screen'
import { isRetryable } from '@/services/api/is-retryable'
import { useIsAuthor } from '@/services/api/use-is-author'
import { useRecipeDeletion } from '@/services/api/use-recipe-deletion'
import { useRecipeDetail } from '@/services/api/use-recipe-detail'

import type { RootStackParameterList } from '../types'

import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import type { CookingProgress } from '@/screens/recipe-detail-screen/recipe-detail-screen'

type SavedProgress = {
  etag: string | undefined;
  value: CookingProgress;
}

const NO_PROGRESS: SavedProgress = { etag: undefined, value: { ingredients: [], steps: [] } }

/**
 * Cooking progress lives in memory: leaving the screen drops it. It holds positions in the recipe, so it starts over
 * once the recipe has another version.
 */
export const RecipeDetailRoute = ({ navigation, route }: NativeStackScreenProps<RootStackParameterList, 'recipeDetail'>) => {
  const { t } = useLingui()
  const { authorId, detail, etag, failedQueries, isNotFound } = useRecipeDetail(route.params.recipeId)
  const isAuthor = useIsAuthor(authorId)
  const recipeDeletion = useRecipeDeletion(route.params.recipeId, () => {
    navigation.popTo('tabs', { params: { params: { notice: 'recipeDeleted' }, screen: 'recipeList' }, screen: 'recipes' })
  })
  const [mode, setMode] = useState<'consultation' | 'cooking'>('consultation')
  const [progress, setProgress] = useState(NO_PROGRESS)

  const goBack = () => {
    navigation.goBack()
  }

  if (detail === undefined) {
    return (
      <PendingRecipe
        failedQueries={failedQueries}
        header={{ leftActions: [{ icon: 'chevronLeft', label: t`Retour`, onPress: goBack }], title: t`Recette` }}
        isNotFound={isNotFound}
      />
    )
  }

  return (
    <RecipeDetailScreen
      {...detail}
      mode={mode}
      onBack={goBack}
      onDelete={isAuthor ? recipeDeletion.delete : undefined}
      onDismissToast={recipeDeletion.dismissError}
      onEdit={
        isAuthor
          ? () => {
              navigation.navigate('recipeForm', { recipeId: route.params.recipeId })
            }
          : undefined
      }
      onExitCooking={
        () => {
          setMode('consultation')
        }
      }
      onFinish={
        () => {
          setMode('consultation')
          setProgress(NO_PROGRESS)
        }
      }
      onProgressChange={
        (value) => {
          setProgress({ etag, value })
        }
      }
      onStartCooking={
        () => {
          setMode('cooking')
        }
      }
      progress={progress.etag === etag ? progress.value : NO_PROGRESS.value}
      toast={
        recipeDeletion.error === null
          ? undefined
          : {
              message: isRetryable(recipeDeletion.error)
                ? t`Suppression impossible. Vérifiez la connexion et réessayez.`
                : t`La recette n'a pas pu être supprimée.`,
              variant: 'error',
            }
      }
    />
  )
}
