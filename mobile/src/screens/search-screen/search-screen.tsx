import { CollectionLayout } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { RecipeRowListSkeleton } from '@/components/recipe/recipe-row-list'
import { SEARCH_MAX_LENGTH, searchEmptyStateOf, SearchFilterRow } from '@/components/search/search-filter-row'
import { SearchHome } from '@/components/search/search-home'
import { SearchResults } from '@/components/search/search-results'
import { SearchSuggestions } from '@/components/search/search-suggestions'
import { collectionState } from '@/utils/collection-state'

import type { RecipeSummary } from '@/components/recipe/recipe'
import type { SearchFilters } from '@/components/search/search-filter-row'
import type { SearchHomeProps } from '@/components/search/search-home'
import type { SearchSort } from '@/components/search/search-results'
import type { SearchSuggestionsProps } from '@/components/search/search-suggestions'


export type SearchScreenProps = SearchHomeProps & {
  readonly autoFocus?: boolean;

  readonly filters?: SearchFilters;

  /** The search applies the food preferences: the count says so. */
  readonly hasPreferences?: boolean;
  readonly isError?: boolean;
  readonly isLoading?: boolean;

  /** Shows a placeholder row under the last result. */
  readonly isLoadingMore?: boolean;
  readonly onBack?: () => void;
  readonly onEndReached?: () => void;
  readonly onQueryChange?: (query: string) => void;
  readonly onRecipePress?: (id: string) => void;
  readonly onRetry?: () => void;
  readonly onSearch?: (query: string) => void;
  readonly onSortChange?: (sort: SearchSort) => void;

  /** The text of the search bar, which then shows it; without it, the bar keeps what is typed. */
  readonly query?: string;

  /** Total number of matches when the results are paginated; the number of results by default. */
  readonly resultCount?: number;

  /** Undefined before any search: the screen shows its home. */
  readonly results?: RecipeSummary[];
  readonly sort?: SearchSort;

  /** While typing: shown instead of the home or the results, without the filters; a recipe opens as a result does. */
  readonly suggestions?: Omit<SearchSuggestionsProps, 'onRecipePress' | 'query'>;
  readonly testID?: string;
}

export const SearchScreen = ({
  testID,
  autoFocus,
  filters,
  hasPreferences,
  isError = false,
  isLoading = false,
  isLoadingMore,
  onBack,
  onEndReached,
  onQueryChange,
  onRecipePress,
  onRetry,
  onSearch,
  onSortChange,
  query,
  resultCount,
  results,
  sort = 'RELEVANCE',
  suggestions,
  ...home
}: SearchScreenProps) => {
  const insets = useSafeAreaInsets()
  const { i18n, t } = useLingui()

  const renderBody = () => {
    if (suggestions !== undefined) {
      return <SearchSuggestions {...suggestions} onRecipePress={onRecipePress} query={query ?? ''} />
    }

    if (results === undefined) {
      return <SearchHome {...home} />
    }

    return (
      <SearchResults
        hasPreferences={hasPreferences}
        isLoadingMore={isLoadingMore}
        onEndReached={onEndReached}
        onRecipePress={onRecipePress}
        onSortChange={onSortChange}
        results={results}
        sort={sort}
        total={resultCount ?? results.length}
      />
    )
  }

  const state = suggestions === undefined ? collectionState({ isEmpty: results?.length === 0, isError, isLoading }) : 'results'

  return (
    <CollectionLayout
      bottomInset={insets.bottom}
      empty={searchEmptyStateOf(i18n, filters)}
      error={
        {
          message: t`La recherche demande une connexion. Vérifiez votre réseau, puis réessayez.`,
          onRetry,
          title: t`Recherche indisponible`,
        }
      }
      filters={(filters === undefined || isError || suggestions !== undefined) ? undefined : <SearchFilterRow {...filters} />}
      onBack={onBack}
      search={
        {
          autoFocus,
          maxLength: SEARCH_MAX_LENGTH,
          onChangeText: onQueryChange,
          onSearch,
          placeholder: t`Recette, ingrédient, catégorie`,
          returnKeyType: 'search',
          value: query,
        }
      }
      skeleton={<RecipeRowListSkeleton />}
      state={state}
      testID={testID}
      topInset={insets.top}
    >
      {renderBody()}
    </CollectionLayout>
  )
}
