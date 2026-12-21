import { CollectionLayout, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { RecipeRowList, RecipeRowListSkeleton } from '@/components/recipe/recipe-row-list'
import { formatResultCount, SearchFilterRow } from '@/components/search/search-filter-row'
import { SearchHome } from '@/components/search/search-home'
import { collectionState } from '@/utils/collection-state'

import type { RecipeSummary } from '@/components/recipe/recipe'
import type { SearchFilters } from '@/components/search/search-filter-row'
import type { SearchHomeProps } from '@/components/search/search-home'

export type SearchScreenProps = SearchHomeProps & {
  readonly autoFocus?: boolean;
  readonly filters?: SearchFilters;
  readonly isError?: boolean;
  readonly isLoading?: boolean;
  readonly onBack?: () => void;
  readonly onRecipePress?: (id: string) => void;
  readonly onRetry?: () => void;
  readonly onSearch?: (query: string) => void;

  /** Total number of matches when the results are paginated; the number of results by default. */
  readonly resultCount?: number;

  /** Undefined before any search: the screen shows its home. */
  readonly results?: RecipeSummary[];
  readonly testID?: string;
}

export const SearchScreen = ({
  testID,
  autoFocus,
  filters,
  isError = false,
  isLoading = false,
  onBack,
  onRecipePress,
  onRetry,
  onSearch,
  resultCount,
  results,
  ...home
}: SearchScreenProps) => {
  const insets = useSafeAreaInsets()
  const { i18n, t } = useLingui()

  const state = collectionState({ isEmpty: results?.length === 0, isError, isLoading })

  const isSearching = results !== undefined || isLoading

  return (
    <CollectionLayout
      bottomInset={insets.bottom}
      empty={
        {
          message: t`Essayez de modifier vos critères de recherche`,
          title: t`Aucun résultat`,
        }
      }
      error={
        {
          message: t`La recherche demande une connexion. Vérifiez votre réseau, puis réessayez.`,
          onRetry,
          title: t`Recherche indisponible`,
        }
      }
      filters={(filters === undefined || !isSearching || isError) ? undefined : <SearchFilterRow {...filters} />}
      onBack={onBack}
      search={{ autoFocus, onSearch, placeholder: t`Recette, ingrédient, catégorie` }}
      skeleton={<RecipeRowListSkeleton />}
      state={state}
      testID={testID}
      topInset={insets.top}
    >
      {
        results === undefined
          ? <SearchHome {...home} />
          : (
              <RecipeRowList
                header={
                  <Text textColor="secondary" variant="caption">
                    {formatResultCount(i18n, resultCount ?? results.length)}
                  </Text>
                }
                onRecipePress={onRecipePress}
                recipes={results}
              />
            )
      }
    </CollectionLayout>
  )
}
