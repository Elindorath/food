import { useLingui } from '@lingui/react/macro'

import { PendingRecipe } from '@/components/recipe/pending-recipe'
import { RecipeDetailScreen } from '@/screens/recipe-detail-screen/recipe-detail-screen'
import { isRetryable } from '@/services/api/is-retryable'
import { useIsAuthor } from '@/services/api/use-is-author'
import { useRecipeDeletion } from '@/services/api/use-recipe-deletion'
import { useRecipeDetail } from '@/services/api/use-recipe-detail'

import type { RootStackParameterList } from '../types'

import { useCooking } from './use-cooking'
import { useRecipePlanning } from './use-recipe-planning'
import { useReviews } from './use-reviews'

import type { NativeStackScreenProps } from '@react-navigation/native-stack'

/** The recipe and its reviews, cooked from it, planned from it, and edited or deleted by its author. */
export const RecipeDetailRoute = ({ navigation, route }: NativeStackScreenProps<RootStackParameterList, 'recipeDetail'>) => {
  const { t } = useLingui()
  const { authorId, detail, failedQueries, isNotFound, versioned } = useRecipeDetail(route.params.recipeId)
  const isAuthor = useIsAuthor(authorId)
  const recipeDeletion = useRecipeDeletion(route.params.recipeId, () => {
    navigation.popTo('tabs', { params: { params: { notice: 'recipeDeleted' }, screen: 'recipeList' }, screen: 'recipes' })
  })
  const planning = useRecipePlanning(route.params.recipeId, (date) => {
    navigation.popTo('tabs', { params: { weekOf: date.toString() }, screen: 'planning' })
  })
  const reviews = useReviews(route.params.recipeId)
  const cooking = useCooking(route.params.recipeId, versioned, reviews)

  if (detail === undefined) {
    return (
      <PendingRecipe
        failedQueries={failedQueries}
        header={{ leftActions: [{ icon: 'chevronLeft', label: t`Retour`, onPress: navigation.goBack }], title: t`Recette` }}
        isNotFound={isNotFound}
      />
    )
  }

  return (
    <RecipeDetailScreen
      {...detail}
      finished={cooking.finishing.finished}
      isFinishing={cooking.finishing.isReading}
      mode={cooking.mode}
      onBack={navigation.goBack}
      onComplete={cooking.finishing.complete}
      onDelete={isAuthor ? recipeDeletion.delete : undefined}
      onDismissToast={
        () => {
          recipeDeletion.dismissError()
          cooking.dismissError()
          cooking.finishing.dismissToast()
          planning.dismissToast()
          reviews.dismissError()
        }
      }
      onEdit={
        isAuthor
          ? () => {
              navigation.navigate('recipeForm', { recipeId: route.params.recipeId })
            }
          : undefined
      }
      onExitCooking={cooking.exit}
      onFinish={
        () => {
          cooking.finishing.finish(detail.servings)
        }
      }
      onFinishDismiss={cooking.finishing.dismissSheet}
      onPlan={planning.plan}
      onProgressChange={cooking.change}
      onRestart={cooking.restart}
      onReview={reviews.review}
      onStartCooking={cooking.start}
      progress={cooking.progress}
      rating={reviews.reviews?.average}
      reviews={reviews.reviews}
      toast={
        recipeDeletion.error === null
          ? (reviews.toast ?? cooking.toast ?? planning.toast)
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
