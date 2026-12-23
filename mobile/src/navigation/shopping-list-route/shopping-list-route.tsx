import { endOfWeek } from '@/components/planning/planning'
import { ShoppingListScreen } from '@/screens/shopping-list-screen/shopping-list-screen'
import { useShoppingChanges } from '@/services/api/use-shopping-changes'

import type { TabParameterList } from '../types'

import { useShoppingIngredients } from './use-shopping-ingredients'
import { useShoppingReferences } from './use-shopping-references'
import { useShownList } from './use-shown-list'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'

import type { ShoppingItem } from '@/components/shopping/shopping'

/** The list of the meals planned from today to the end of the week, and the items added by hand. */
export const ShoppingListRoute = ({ navigation }: BottomTabScreenProps<TabParameterList, 'shoppingList'>) => {
  const { from, until } = shoppingPeriod()
  const { items, stocked, ...list } = useShownList(from, until)
  const references = useShoppingReferences()
  const changes = useShoppingChanges()
  const ingredients = useShoppingIngredients(changes.addIngredient)

  return (
    <>
      <ShoppingListScreen
        aisleLocations={references.aisleLocations}
        aisles={references.aisles}
        changeError={list.changeError}
        hasError={list.hasError}
        isLoading={list.isLoading}
        items={items}
        locations={references.locations}
        offlineSince={list.offlineSince}
        onAddIngredient={ingredients.onAddIngredient}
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
        onCreateIngredient={ingredients.onCreateIngredient}
        onDismissError={list.dismissChangeError}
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
        onQueryChange={ingredients.onQueryChange}
        onRemoveItem={
          (id) => {
            const item = findItem(items, id)

            if (item !== undefined) {
              changes.remove(item)
            }
          }
        }
        onRestoreItem={changes.restore}
        onRetry={list.retry}
        onUnstock={
          (id) => {
            const ingredient = stocked.find((covered) => {
              return covered.id === id
            })

            if (ingredient !== undefined) {
              changes.addIngredient({ ...ingredient, defaultAisleCode: ingredient.aisle })
            }
          }
        }
        stocked={stocked}
        suggestions={ingredients.suggestions}
        units={references.units}
        until={until}
      />
      {ingredients.sheet}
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
