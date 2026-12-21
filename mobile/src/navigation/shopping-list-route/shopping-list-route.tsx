import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { endOfWeek } from '@/components/planning/planning'
import { ShoppingListScreen } from '@/screens/shopping-list-screen/shopping-list-screen'
import { isRetryable } from '@/services/api/is-retryable'
import { useAisleKinds } from '@/services/api/use-aisle-kinds'
import { useIngredientOptions } from '@/services/api/use-ingredient-options'
import { useShoppingChanges } from '@/services/api/use-shopping-changes'
import { useShoppingList } from '@/services/api/use-shopping-list'
import { useUnits } from '@/services/api/use-units'

import type { TabParameterList } from '../types'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'

import type { ShoppingItem } from '@/components/shopping/shopping'

/** The list of the meals planned from today to the end of the week, and the items added by hand. */
export const ShoppingListRoute = ({ navigation }: BottomTabScreenProps<TabParameterList, 'shoppingList'>) => {
  const { from, until } = shoppingPeriod()
  const list = useShoppingList(from, until)
  const aisles = useAisleKinds()
  const units = useUnits()
  const changes = useShoppingChanges()
  const changeError = useChangeError(changes.error)
  const [query, setQuery] = useState('')
  const suggestions = useIngredientOptions(query)
  const items = list.data ?? []

  return (
    <ShoppingListScreen
      aisles={aisles.data}
      changeError={changeError}
      hasError={list.isError}
      isLoading={list.isPending}
      items={items}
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
      onDismissError={changes.dismissError}
      onOpenPlanning={
        () => {
          navigation.navigate('planning')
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
      suggestions={suggestions}
      units={units.data}
      until={until}
    />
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
