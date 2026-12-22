import { useState } from 'react'

import { useSheet } from '@/hooks/use-sheet'

import type { PlannedMeal } from '@/components/planning/planning'
import type { PlanningToast } from '@/components/planning/planning-overlays'

/** The sheet of a planned meal, and the Toast of its changes. */
const useMealSheet = () => {
  const sheet = useSheet<PlannedMeal>()
  const [toast, setToast] = useState<PlanningToast>()

  return { ...sheet, setToast, toast }
}

export { useMealSheet }
