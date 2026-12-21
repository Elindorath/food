import { useRef, useState } from 'react'

import { endOfWeek } from '@/components/planning/planning'
import { ShoppingListScreen } from '@/screens/shopping-list-screen/shopping-list-screen'

import type { TabParameterList } from '../types'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'

import type { ShoppingItem } from '@/components/shopping/shopping'

/**
 * Keeps the items added by hand in memory for the session, until planning and stock data exist.
 * The list covers the meals up to the end of the week.
 */
export const ShoppingListRoute = ({ navigation }: BottomTabScreenProps<TabParameterList, 'shoppingList'>) => {
  const [items, setItems] = useState<ShoppingItem[]>([])
  const removedPositionsRef = useRef(new Map<string, number>())

  const update = (id: string, change: Partial<ShoppingItem>) => {
    setItems((current) => {
      return current.map((item) => {
        return item.id === id ? { ...item, ...change } : item
      })
    })
  }

  return (
    <ShoppingListScreen
      items={items}
      onChangeItem={update}
      onCheckItem={
        (id, checked) => {
          update(id, { checked })
        }
      }
      onCreateItem={
        (name) => {
          setItems((current) => {
            return [...current, { id: `${name}-${String(Date.now())}`, name, aisle: 'other', checked: false, usages: [] }]
          })
        }
      }
      onOpenPlanning={
        () => {
          navigation.navigate('planning')
        }
      }
      onPutAway={
        () => {
          setItems((current) => {
            return current.filter((item) => {
              return !item.checked
            })
          })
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
      until={endOfWeek(Temporal.Now.plainDateISO())}
    />
  )
}
