import { useState } from 'react'
import { Keyboard } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { FiltersSheet } from '@/components/search/filters-sheet'
import { CookWithStockSheet } from '@/components/stock/cook-with-stock-sheet'
import { SearchScreen } from '@/screens/search-screen/search-screen'
import { useRecipeSearch } from '@/services/api/use-recipe-search'
import { useStock } from '@/services/api/use-stock'
import { useUnits } from '@/services/api/use-units'

import type { RecipesStackParameterList, RootStackParameterList } from '../types'
import { useRecipeFilters } from '../use-recipe-filters'

import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import type { SearchSort } from '@/components/search/search-results'
import type { StockItem } from '@/components/stock/stock'

type ChosenIngredient = Pick<StockItem, 'ingredientId' | 'name'>

type SearchRouteProps = CompositeScreenProps<
  NativeStackScreenProps<RecipesStackParameterList, 'search'>,
  NativeStackScreenProps<RootStackParameterList>
>

/**
 * Searches as the text is typed, by the ingredients chosen in « Cuisiner avec ce que j'ai » and within the filters,
 * which start from the food preferences; without text, ingredients nor a filter other than a preference, shows the
 * home of Search.
 */
export const SearchRoute = ({ navigation, route }: SearchRouteProps) => {
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SearchSort>('RELEVANCE')
  const { chosen, isChoosing, setChosen, setIsChoosing } = useChoosing(route.params)
  const { hasBatches, items, units } = useStockToCookWith()
  const chosenIds = chosen.map(({ ingredientId }) => {
    return ingredientId
  })
  const filters = useRecipeFilters({ chosenIngredientIds: chosenIds, query })
  const search = useRecipeSearch(query, sort, { filters: filters.query, ingredientIds: chosenIds, isFiltered: filters.isFiltered })
  const chips = [
    ...chosen.map(({ ingredientId, name }) => {
      return {
        label: name,
        onRemove: () => {
          setChosen(chosen.filter((ingredient) => {
            return ingredient.ingredientId !== ingredientId
          }))
        },
      }
    }),
    ...filters.chips,
  ]

  return (
    <>
      <SearchScreen
        autoFocus={route.params?.chooseIngredients !== true && route.params?.ingredients === undefined}
        filters={
          {
            active: chips,
            count: filters.count,
            onReset: filters.isInitial ? undefined : filters.reset,
            shortcuts: filters.shortcuts,
            onPress: () => {
              Keyboard.dismiss()
              filters.open()
            },
          }
        }
        hasPreferences={filters.hasPreferences}
        isError={search.isError}
        isLoading={search.isLoading}
        isLoadingMore={search.isLoadingMore}
        onBack={
          () => {
            navigation.goBack()
          }
        }
        onCookWithStock={
          hasBatches
            ? () => {
                Keyboard.dismiss()
                setIsChoosing(true)
              }
            : undefined
        }
        onEndReached={search.loadMore}
        onQueryChange={setQuery}
        onRecipePress={
          (id) => {
            navigation.navigate('recipeDetail', { recipeId: id })
          }
        }
        onRetry={search.retry}
        // The search runs as the text is typed: the search button only closes the keyboard.
        onSearch={
          () => {
            Keyboard.dismiss()
          }
        }
        onSortChange={setSort}
        resultCount={search.total}
        results={search.results}
        sort={sort}
      />
      <CookWithStockSheet
        bottomInset={insets.bottom}
        items={items}
        onDismiss={
          () => {
            setIsChoosing(false)
          }
        }
        onSubmit={
          (ingredientIds) => {
            setChosen(chosenOf(items, ingredientIds))
            setIsChoosing(false)
          }
        }
        today={Temporal.Now.plainDateISO()}
        topInset={insets.top}
        units={units}
        visible={isChoosing}
      />
      <FiltersSheet bottomInset={insets.bottom} state={filters.sheet} topInset={insets.top} />
    </>
  )
}

// The ingredients of `ingredientIds`, named as in the stock.
const chosenOf = (items: StockItem[], ingredientIds: string[]): ChosenIngredient[] => {
  const names = new Map(items.map(({ ingredientId, name }) => {
    return [ingredientId, name]
  }))

  return ingredientIds.map((ingredientId) => {
    return { ingredientId, name: names.get(ingredientId) ?? '' }
  })
}

/**
 * Whether « Cuisiner avec ce que j'ai » is open, and the ingredients searched with. Each time the route asks, it opens
 * again, or searches with the ingredients the route brings.
 */
const useChoosing = (parameters: SearchRouteProps['route']['params']) => {
  const [isChoosing, setIsChoosing] = useState(parameters?.chooseIngredients === true)
  const [chosen, setChosen] = useState<ChosenIngredient[]>(parameters?.ingredients ?? [])
  const [seen, setSeen] = useState(parameters)

  if (parameters !== seen) {
    setSeen(parameters)

    if (parameters?.chooseIngredients === true) {
      setIsChoosing(true)
    }

    if (parameters?.ingredients !== undefined) {
      setChosen(parameters.ingredients)
    }
  }

  return { chosen, isChoosing, setChosen, setIsChoosing }
}

/** The stock and the units « Cuisiner avec ce que j'ai » lists; it is offered only with a batch in stock. */
const useStockToCookWith = () => {
  const stock = useStock()
  const units = useUnits()
  const items = stock.data ?? []

  return {
    hasBatches: items.some(({ isBasic }) => {
      return !isBasic
    }),
    items,
    units: units.data ?? [],
  }
}
