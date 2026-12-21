import { useRef, useState } from 'react'

import { useSettings } from '@/account/settings'
import { InventoryScreen } from '@/screens/inventory-screen/inventory-screen'

import type { TabParameterList } from '../types'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'

import type { StockItem } from '@/components/stock/stock'

type Reminders = 'disabled' | 'enabled' | 'unasked'

/**
 * Keeps the stock and the reminders answer in memory for the session, until stock data and notifications exist.
 * « Activer les rappels » makes no system request yet.
 */
export const InventoryRoute = ({ navigation }: BottomTabScreenProps<TabParameterList, 'inventory'>) => {
  const [items, setItems] = useState<StockItem[]>([])
  const [reminders, setReminders] = useState<Reminders>('unasked')
  const removedPositionsRef = useRef(new Map<string, number>())
  const { settings } = useSettings()

  return (
    <InventoryScreen
      askReminders={reminders === 'unasked'}
      items={items}
      onAddItem={
        (item) => {
          setItems((current) => {
            return [...current, { ...item, id: `${item.name}-${String(Date.now())}` }]
          })
        }
      }
      onChangeItem={
        (id, change) => {
          setItems((current) => {
            return current.map((item) => {
              return item.id === id ? { ...item, ...change } : item
            })
          })
        }
      }
      onCookWithStock={
        () => {
          navigation.navigate('recipes', { screen: 'search' })
        }
      }
      onEnableReminders={
        () => {
          setReminders('enabled')
        }
      }
      onOpenShoppingList={
        () => {
          navigation.navigate('shoppingList')
        }
      }
      onPostponeReminders={
        () => {
          setReminders('disabled')
        }
      }
      onRemoveItem={
        (id) => {
          removedPositionsRef.current.set(id, items.findIndex((item) => {
            return item.id === id
          }))
          setItems(items.filter((item) => {
            return item.id !== id
          }))
        }
      }
      onRestoreItem={
        (item) => {
          const position = removedPositionsRef.current.get(item.id) ?? items.length

          setItems([...items.slice(0, position), item, ...items.slice(position)])
        }
      }
      reminder={settings.reminder}
      remindersDisabled={reminders === 'disabled'}
    />
  )
}
