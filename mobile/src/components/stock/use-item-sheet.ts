import { useLingui } from '@lingui/react/macro'
import { useEffect, useEffectEvent, useRef } from 'react'

import { toShownBatch } from '@/components/recipe/shown-quantity'
import { useSheet } from '@/hooks/use-sheet'

import { changeOf } from './stock'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { StockItem, StockItemChange } from './stock'

type ItemSheetOptions = RequestedItem & {

  /** Calls `open` when an item may be opened. */
  readonly guard: (open: () => void) => void;
  readonly units: UnitOption[];
  readonly onChangeItem?: (id: string, change: StockItemChange) => void;
}

type RequestedItem = {

  /** Called once the requested item was handled, whether it is still in the stock or not. */
  readonly onOpenRequestedItem?: () => void;

  /** Item whose sheet opens at once, as if it was pressed. */
  readonly requestedItemId?: string;
}

/**
 * The sheet of a listed item, which shows its quantity in the chosen unit system and keeps its changes until it closes;
 * a batch made a basic leaves the stock at once.
 */
const useItemSheet = (items: StockItem[], { requestedItemId, guard, onChangeItem, onOpenRequestedItem, units }: ItemSheetOptions) => {
  const { i18n } = useLingui()
  const sheet = useSheet<StockItem>()

  /** The item left the stock from its sheet: closing it sends nothing. A ref, as the sheet may call back an earlier render. */
  const isDiscardedRef = useRef(false)

  const open = (item: StockItem) => {
    guard(() => {
      isDiscardedRef.current = false
      sheet.open(toShownBatch(i18n, item, units))
    })
  }

  useRequestedItem(items, { requestedItemId, onOpenRequestedItem }, open)

  const discard = () => {
    isDiscardedRef.current = true
    sheet.close()
  }

  return {
    ...sheet,
    discard,
    open,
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

      const change = changeOf(toShownBatch(i18n, original, units), edited)

      if (Object.keys(change).length > 0) {
        onChangeItem?.(edited.id, change)
      }

      return edited
    },
  }
}

/** Opens the requested item, if any, then calls back. */
const useRequestedItem = (items: StockItem[], { requestedItemId, onOpenRequestedItem }: RequestedItem, open: (item: StockItem) => void) => {
  const openRequestedItem = useEffectEvent(() => {
    const requested = items.find(({ id }) => {
      return id === requestedItemId
    })

    if (requested !== undefined) {
      open(requested)
    }

    onOpenRequestedItem?.()
  })

  useEffect(() => {
    if (requestedItemId !== undefined) {
      openRequestedItem()
    }
  }, [requestedItemId])
}

export { useItemSheet }
