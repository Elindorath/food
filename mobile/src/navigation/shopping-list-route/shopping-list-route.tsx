import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { endOfWeek } from '@/components/planning/planning'
import { ShoppingListScreen } from '@/screens/shopping-list-screen/shopping-list-screen'
import { isRetryable } from '@/services/api/is-retryable'
import { useIngredientOptions } from '@/services/api/use-ingredient-options'
import { useShoppingChanges } from '@/services/api/use-shopping-changes'
import { useShoppingList } from '@/services/api/use-shopping-list'

import { useNewIngredient } from '../new-ingredient/new-ingredient'
import type { TabParameterList } from '../types'

import { useShoppingReferences } from './use-shopping-references'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'

import type { ShoppingItem } from '@/components/shopping/shopping'

/** The list of the meals planned from today to the end of the week, and the items added by hand. */
export const ShoppingListRoute = ({ navigation }: BottomTabScreenProps<TabParameterList, 'shoppingList'>) => {
  const { from, until } = shoppingPeriod()
  const list = useShoppingList(from, until)
  const references = useShoppingReferences()
  const changes = useShoppingChanges()
  const changeError = useChangeError(changes.error)
  const [query, setQuery] = useState('')
  const suggestions = useIngredientOptions(query)
  const ingredientSheet = useNewIngredient()
  const items = list.data?.items ?? []

  return (
    <>
      <ShoppingListScreen
        aisleLocations={references.aisleLocations}
        aisles={references.aisles}
        changeError={changeError}
        hasError={list.isError}
        isLoading={list.isPending}
        items={items}
        locations={references.locations}
        onAddIngredient={changes.add}
        onChangeItem={
          (id, change) => {
            const item = findItem(items, id)

            if (item !== undefined) {
              changes.changeAdded(item, change)
            }
          }
        }
        onCheckItem={
          (id, isChecked) => {
            const item = findItem(items, id)

            if (item !== undefined) {
              changes.check(item, isChecked)
            }
          }
        }
        onCreateIngredient={
          (name, add) => {
            ingredientSheet.open(name, ({ id }) => {
              add(id)
            })
          }
        }
        onDismissError={changes.dismissError}
        onOpenPlanning={
          () => {
            navigation.navigate('planning')
          }
        }
        onPutAway={
          (chosen) => {
            changes.putAway(items.filter(({ id }) => {
              return Object.hasOwn(chosen, id)
            }), chosen)
          }
        }
        onQueryChange={setQuery}
        onRemoveItem={
          (id) => {
            const item = findItem(items, id)

            if (item !== undefined) {
              changes.remove(item)
            }
          }
        }
        onRestoreItem={changes.restore}
        onRetry={
          () => {
            void list.refetch()
          }
        }
        onUnstock={changes.add}
        stocked={list.data?.stocked}
        suggestions={suggestions}
        units={references.units}
        until={until}
      />
      {ingredientSheet.sheet}
    </>
  )
}

const findItem = (items: ShoppingItem[], id: string) => {
  return items.find((listed) => {
    return listed.id === id
  })
}

/** From today to the end of the week. */
const shoppingPeriod = () => {
  const today = Temporal.Now.plainDateISO()

  return { from: today, until: endOfWeek(today) }
}

/** The message of a change the API refused, or undefined. */
const useChangeError = (error: Error | null) => {
  const { t } = useLingui()

  if (error === null) {
    return undefined
  }

  return isRetryable(error) ? t`La liste n'a pas pu être modifiée. Vérifiez la connexion et réessayez.` : t`La liste n'a pas pu être modifiée.`
}
