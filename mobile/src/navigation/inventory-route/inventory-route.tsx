import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { useSettings } from '@/account/settings'
import { InventoryScreen } from '@/screens/inventory-screen/inventory-screen'
import { isRetryable } from '@/services/api/is-retryable'
import { useStock } from '@/services/api/use-stock'
import { useStockChanges } from '@/services/api/use-stock-changes'
import { useStorageLocationKinds } from '@/services/api/use-storage-location-kinds'
import { useUnits } from '@/services/api/use-units'

import type { TabParameterList } from '../types'

import { useStockIngredients } from './use-stock-ingredients'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'

import type { StockItem } from '@/components/stock/stock'

type Reminders = 'disabled' | 'enabled' | 'unasked'

/**
 * The batches and the basics of the stock.
 * The reminders answer is kept in memory for the session, until notifications exist: « Activer les rappels » makes no system request yet.
 */
export const InventoryRoute = ({ navigation }: BottomTabScreenProps<TabParameterList, 'inventory'>) => {
  const stock = useStock()
  const locations = useStorageLocationKinds()
  const units = useUnits()
  const changes = useStockChanges()
  const changeError = useChangeError(changes.error)
  const [query, setQuery] = useState('')
  const ingredients = useStockIngredients(query)
  const reminders = useReminders()
  const items = stock.data ?? []

  return (
    <>
      <InventoryScreen
        askReminders={reminders.isUnasked}
        changeError={changeError}
        hasError={stock.isError}
        isLoading={stock.isPending}
        items={items}
        locations={locations.data}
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
            navigation.navigate('recipes', { params: { chooseIngredients: true }, screen: 'search' })
          }
        }
        onCreateIngredient={ingredients.onCreateIngredient}
        onDismissError={changes.dismissError}
        onEnableReminders={reminders.enable}
        onOpenShoppingList={
          () => {
            navigation.navigate('shoppingList')
          }
        }
        onPostponeReminders={reminders.postpone}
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
            void stock.refetch()
          }
        }
        reminder={reminders.reminder}
        remindersDisabled={reminders.isDisabled}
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

/** The reminders as set in the account, and the answer to « Recevoir un rappel ? » for the session. */
const useReminders = () => {
  const [reminders, setReminders] = useState<Reminders>('unasked')
  const { settings } = useSettings()

  return {
    isDisabled: reminders === 'disabled',
    isUnasked: reminders === 'unasked',
    reminder: settings.reminder,
    enable: () => {
      setReminders('enabled')
    },
    postpone: () => {
      setReminders('disabled')
    },
  }
}
