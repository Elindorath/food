import { useLingui } from '@lingui/react/macro'

import { InventoryScreen } from '@/screens/inventory-screen/inventory-screen'
import { isRetryable } from '@/services/api/is-retryable'
import { useReadState } from '@/services/api/use-read-state'
import { useStock } from '@/services/api/use-stock'
import { useStockChanges } from '@/services/api/use-stock-changes'
import { useStorageLocationKinds } from '@/services/api/use-storage-location-kinds'
import { useUnits } from '@/services/api/use-units'

import type { TabParameterList } from '../types'

import { useReminders } from './use-reminders'
import { useStockIngredients } from './use-stock-ingredients'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'

import type { StockItem } from '@/components/stock/stock'

/** The batches and the basics of the stock. */
export const InventoryRoute = ({ navigation, route }: BottomTabScreenProps<TabParameterList, 'inventory'>) => {
  const stock = useStock()
  const { hasError, isLoading, offlineSince } = useReadState(stock)
  const locations = useStorageLocationKinds()
  const units = useUnits()
  const changes = useStockChanges()
  const changeError = useChangeError(changes.error)
  const ingredients = useStockIngredients()
  const reminders = useReminders()
  const items = stock.data ?? []

  return (
    <>
      <InventoryScreen
        askReminders={reminders.isUnasked}
        changeError={changeError}
        hasError={hasError}
        isLoading={isLoading}
        items={items}
        locations={locations.data}
        offlineSince={offlineSince}
        onAddItem={changes.add}
        onChangeItem={
          (id, change) => {
            const item = findItem(items, id)

            if (item !== undefined) {
              changes.change(item, change)
            }
          }
        }
        onCookWithStock={
          () => {
            navigation.navigate('recipes', { initial: false, params: { chooseIngredients: true }, screen: 'search' })
          }
        }
        onCreateIngredient={ingredients.onCreateIngredient}
        onDismissError={changes.dismissError}
        onEnableReminders={reminders.enable}
        onOpenRequestedItem={
          () => {
            navigation.setParams({ itemId: undefined })
          }
        }
        onOpenShoppingList={
          () => {
            navigation.navigate('shoppingList')
          }
        }
        onPostponeReminders={reminders.postpone}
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
        onRetry={
          () => {
            void stock.refetch()
          }
        }
        reminder={reminders.reminder}
        remindersDisabled={reminders.isDisabled}
        requestedItemId={stock.data && route.params?.itemId}
        suggestions={ingredients.suggestions}
        units={units.data}
      />
      {ingredients.sheet}
    </>
  )
}

const findItem = (items: StockItem[], id: string) => {
  return items.find((listed) => {
    return listed.id === id
  })
}

/** The message of a change the API refused, or undefined. */
const useChangeError = (error: Error | null) => {
  const { t } = useLingui()

  if (error === null) {
    return undefined
  }

  return isRetryable(error) ? t`Le stock n'a pas pu être modifié. Vérifiez la connexion et réessayez.` : t`Le stock n'a pas pu être modifié.`
}
