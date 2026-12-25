import { useEffect, useEffectEvent } from 'react'

import { useSheet } from '@/hooks/use-sheet'

import type { PlannedMeal, Slot } from './planning'

type PlanningSheetsOptions = RequestedSlot & {

  /** Calls `open` when a sheet may be opened. */
  readonly guard: (open: () => void) => void;

  /** The sheet that fills a slot opens. */
  readonly onOpenSlotSheet?: () => void;
}

type RequestedSlot = {

  /** Called once the requested slot was handled, its sheet open or not. */
  readonly onOpenRequestedSlot?: () => void;

  /** Slot whose sheet opens at once, as if it was pressed. */
  readonly requestedSlot?: Slot;
}

/** The sheet of a planned meal and the one that fills a slot. */
const usePlanningSheets = ({ guard, onOpenRequestedSlot, onOpenSlotSheet, requestedSlot }: PlanningSheetsOptions) => {
  const mealSheet = useSheet<PlannedMeal>()
  const slotSheet = useSheet<Slot>()

  const openSlot = (slot: Slot) => {
    guard(() => {
      onOpenSlotSheet?.()
      slotSheet.open(slot)
    })
  }

  useRequestedSlot({ onOpenRequestedSlot, requestedSlot }, openSlot)

  return {
    mealSheet: {
      ...mealSheet,
      open: (meal: PlannedMeal) => {
        guard(() => {
          mealSheet.open(meal)
        })
      },
    },
    slotSheet: { ...slotSheet, open: openSlot },
  }
}

/** Opens the requested slot, if any, then calls back. */
const useRequestedSlot = ({ onOpenRequestedSlot, requestedSlot }: RequestedSlot, open: (slot: Slot) => void) => {
  const isRequested = requestedSlot !== undefined

  const openRequestedSlot = useEffectEvent(() => {
    if (requestedSlot === undefined) {
      return
    }

    open(requestedSlot)
    onOpenRequestedSlot?.()
  })

  useEffect(() => {
    if (isRequested) {
      openRequestedSlot()
    }
  }, [isRequested])
}

export { usePlanningSheets }
