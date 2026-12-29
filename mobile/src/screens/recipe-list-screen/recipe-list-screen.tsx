import { Banner, CollectionLayout } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { FloatingToast } from '@/components/floating-toast'
import { RecipeTileGrid, RecipeTileGridSkeleton } from '@/components/recipe/recipe-tile-grid'
import { useSignInPrompt } from '@/session/use-sign-in-prompt'
import { collectionState } from '@/utils/collection-state'

import type { ScreenToast } from '@/components/floating-toast'
import type { RecipeSummary } from '@/components/recipe/recipe'

export type RecipeListScreenProps = {
  readonly isError?: boolean;
  readonly isLoading?: boolean;

  /** The shown recipes come from the device: they open, but none can be added. */
  readonly isOffline?: boolean;
  readonly onAddRecipe?: () => void;
  readonly onDismissToast?: () => void;

  /** Called when the search bar gets focus. */
  readonly onOpenSearch?: () => void;
  readonly onRecipePress?: (id: string) => void;
  readonly onRetry?: () => void;
  readonly recipes?: RecipeSummary[];
  readonly testID?: string;
  readonly toast?: ScreenToast;
}

export const RecipeListScreen = ({
  testID,
  isError = false,
  isLoading = false,
  isOffline = false,
  onAddRecipe,
  onDismissToast,
  onOpenSearch,
  onRecipePress,
  onRetry,
  recipes = [],
  toast,
}: RecipeListScreenProps) => {
  const insets = useSafeAreaInsets()
  const { t } = useLingui()
  const recipeAdditionLabel = t`Ajouter une recette`

  const signInPrompt = useSignInPrompt()
  const readState = collectionState({ isEmpty: recipes.length === 0, isError, isLoading })
  const isSignInNeeded = readState === 'error' && signInPrompt !== undefined

  return (
    <>
      <CollectionLayout
        bottomInset={insets.bottom}
        empty={
          isSignInNeeded
            ? signInPrompt
            : {
                action: onAddRecipe && { label: recipeAdditionLabel, onPress: onAddRecipe },
                icon: 'chefHat',
                message: t`Ajoutez votre première recette pour la retrouver ici.`,
                title: t`Aucune recette`,
              }
        }
        error={
          {
            message: t`Vérifiez votre connexion, puis réessayez.`,
            onRetry,
            title: t`Impossible de charger vos recettes`,
          }
        }
        header={
          {
            rightActions: onAddRecipe === undefined
              ? undefined
              : [{ icon: 'circlePlus', label: recipeAdditionLabel, onPress: onAddRecipe }],
            title: t`Mes recettes`,
          }
        }
        search={
          onOpenSearch === undefined
            ? undefined
            : {
                placeholder: t`Rechercher une recette`,
                onFocus: () => {
                  onOpenSearch()
                },
                onSearch: () => {
                  onOpenSearch()
                },
              }
        }
        skeleton={<RecipeTileGridSkeleton />}
        state={isSignInNeeded ? 'empty' : readState}
        testID={testID}
        topInset={insets.top}
      >
        {
          isOffline && (
            <Banner
              message={t`Vos recettes s’ouvrent sans réseau. Les modifications et la recherche reprendront au retour du réseau.`}
              title={t`Hors ligne`}
              variant="warning"
            />
          )
        }
        <RecipeTileGrid onRecipePress={onRecipePress} recipes={recipes} />
      </CollectionLayout>
      {toast !== undefined && <FloatingToast onDismiss={onDismissToast} toast={toast} />}
    </>
  )
}
