import { useRef } from 'react'

import { useSheet } from '@/hooks/use-sheet'

import { changeOf } from './stock'

import type { StockItem, StockItemChange } from './stock'

/** The sheet of a listed item, which keeps its changes until it closes; a batch made a basic leaves the stock at once. */
export const useItemSheet = (items: StockItem[], onChangeItem?: (id: string, change: StockItemChange) => void) => {
  const sheet = useSheet<StockItem>()

  /** The item left the stock from its sheet: closing it sends nothing. A ref, as the sheet may call back an earlier render. */
  const isDiscardedRef = useRef(false)

  const discard = () => {
    isDiscardedRef.current = true
    sheet.close()
  }

  return {
    ...sheet,
    discard,
    change: (change: StockItemChange) => {
      const edited = sheet.content

      if (edited === undefined) {
        return
      }

      if (change.isBasic === true) {
        discard()
        onChangeItem?.(edited.id, { isBasic: true })

        return
      }

      sheet.update({ ...edited, ...change })
    },

    /** Sends the fields changed in the sheet, then closes it; returns the item when it stays in the stock. */
    dismiss: (): StockItem | undefined => {
      const edited = sheet.content
      const original = items.find(({ id }) => {
        return id === edited?.id
      })

      sheet.close()

      if (edited === undefined || original === undefined || isDiscardedRef.current) {
        return undefined
      }

      const change = changeOf(original, edited)

      if (Object.keys(change).length > 0) {
        onChangeItem?.(edited.id, change)
      }

      return edited
    },

    open: (item: StockItem) => {
      isDiscardedRef.current = false
      sheet.open(item)
    },
  }
}
