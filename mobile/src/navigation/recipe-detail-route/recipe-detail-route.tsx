import { ErrorState, LoadingSkeleton, ScreenLayout } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { RecipeDetailScreen } from '@/screens/recipe-detail-screen/recipe-detail-screen'
import { useRecipeDetail } from '@/services/api/use-recipe-detail'

import type { RootStackParameterList } from '../types'

import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { UseQueryResult } from '@tanstack/react-query'

import type { CookingProgress } from '@/screens/recipe-detail-screen/recipe-detail-screen'

const NO_PROGRESS: CookingProgress = { ingredients: [], steps: [] }

type PendingRecipeProps = {
  readonly failedQueries: ReadonlyArray<Pick<UseQueryResult, 'refetch'>>;
  readonly isNotFound: boolean;
}

/** Cooking progress lives in memory: leaving the screen drops it. */
export const RecipeDetailRoute = ({ navigation, route }: NativeStackScreenProps<RootStackParameterList, 'recipeDetail'>) => {
  const { t } = useLingui()
  const insets = useSafeAreaInsets()
  const { detail, failedQueries, isNotFound } = useRecipeDetail(route.params.recipeId)
  const [mode, setMode] = useState<'consultation' | 'cooking'>('consultation')
  const [progress, setProgress] = useState(NO_PROGRESS)

  const goBack = () => {
    navigation.goBack()
  }

  if (detail !== undefined) {
    return (
      <RecipeDetailScreen
        {...detail}
        mode={mode}
        onBack={goBack}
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
        onProgressChange={setProgress}
        onStartCooking={
          () => {
            setMode('cooking')
          }
        }
        progress={progress}
      />
    )
  }

  return (
    <ScreenLayout
      bottomInset={insets.bottom}
      header={{ leftActions: [{ icon: 'chevronLeft', label: t`Retour`, onPress: goBack }], title: t`Recette` }}
      topInset={insets.top}
    >
      <PendingRecipe failedQueries={failedQueries} isNotFound={isNotFound} />
    </ScreenLayout>
  )
}

/** Skeleton of a recipe being loaded, or the error it failed with. */
const PendingRecipe = ({ failedQueries, isNotFound }: PendingRecipeProps) => {
  const { t } = useLingui()

  if (isNotFound) {
    return <ErrorState message={t`Elle a peut-être été supprimée.`} title={t`Recette introuvable`} />
  }

  if (failedQueries.length > 0) {
    return (
      <ErrorState
        message={t`Vérifiez votre connexion, puis réessayez.`}
        onRetry={
          () => {
            for (const query of failedQueries) {
              void query.refetch()
            }
          }
        }
        title={t`Impossible de charger la recette`}
      />
    )
  }

  return <LoadingSkeleton type="card" />
}
