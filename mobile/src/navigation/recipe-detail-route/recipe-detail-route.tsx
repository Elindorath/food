import { useLingui } from '@lingui/react/macro'

import { PendingRecipe } from '@/components/recipe/pending-recipe'
import { RecipeDetailScreen } from '@/screens/recipe-detail-screen/recipe-detail-screen'
import { isRetryable } from '@/services/api/is-retryable'
import { useRecipeDeletion } from '@/services/api/use-recipe-deletion'
import { useRecipeDetail } from '@/services/api/use-recipe-detail'

import type { RootStackParameterList } from '../types'

import { usePhotoStatusBar } from './use-photo-status-bar'
import { useRecipePlanning } from './use-recipe-planning'
import { useReviews } from './use-reviews'
import { useShownRecipe } from './use-shown-recipe'

import type { NativeStackScreenProps } from '@react-navigation/native-stack'

/**
 * The recipe for the servings chosen, with what the stock covers of it and its next meal; cooked from it, planned from
 * it, its missing ingredients added to the shopping list, and edited or deleted by its author.
 */
export const RecipeDetailRoute = ({ navigation, route }: NativeStackScreenProps<RootStackParameterList, 'recipeDetail'>) => {
  const { t } = useLingui()
  const { detail, failedQueries, isAuthor, isNotFound, versioned } = useRecipeDetail(route.params.recipeId)
  const photoStatusBar = usePhotoStatusBar(navigation, detail?.imageUrl)
  const recipeDeletion = useRecipeDeletion(route.params.recipeId, () => {
    navigation.popTo('tabs', { params: { params: { notice: 'recipeDeleted' }, screen: 'recipeList' }, screen: 'recipes' })
  })
  const planning = useRecipePlanning(route.params.recipeId, (date) => {
    navigation.popTo('tabs', { params: { weekOf: date.toString() }, screen: 'planning' })
  })
  const reviews = useReviews(route.params.recipeId)
  const shown = useShownRecipe(route.params.recipeId, { detail, reviews, versioned }, () => {
    navigation.popTo('tabs', { screen: 'shoppingList' })
  })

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
      {...photoStatusBar}
      avoidedIngredients={shown.avoidedIngredients}
      finished={shown.cooking.finishing.finished}
      ingredients={shown.ingredients}
      isFinishing={shown.cooking.finishing.isReading}
      isServingsLocked={shown.isServingsLocked}
      missingCount={shown.missingCount}
      mode={shown.cooking.mode}
      onBack={navigation.goBack}
      onComplete={shown.cooking.finishing.complete}
      onDelete={isAuthor ? recipeDeletion.delete : undefined}
      onDismissToast={
        () => {
          recipeDeletion.dismissError()
          shown.dismissToast()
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
      onExitCooking={shown.cooking.exit}
      onFinish={
        () => {
          shown.cooking.finishing.finish(shown.servings ?? detail.servings)
        }
      }
      onFinishDismiss={shown.cooking.finishing.dismissSheet}
      onPlan={planning.plan}
      onProgressChange={shown.cooking.change}
      onRestart={shown.cooking.restart}
      onReview={reviews.review}
      onServingsChange={shown.chooseServings}
      onStartCooking={shown.cooking.start}
      plannedMeal={planning.nextMeal}
      progress={shown.cooking.progress}
      rating={reviews.reviews?.average}
      reviews={reviews.reviews}
      servings={shown.servings}
      shoppingAction={shown.shoppingAction}
      toast={
        recipeDeletion.error === null
          ? (reviews.toast ?? shown.toast ?? planning.toast)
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
