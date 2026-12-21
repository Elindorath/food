import { useState } from 'react'

import type { CookingProgress } from '@/screens/recipe-detail-screen/recipe-detail-screen'

type SavedProgress = {
  etag: string | undefined;
  value: CookingProgress;
}

const NO_PROGRESS: SavedProgress = { etag: undefined, value: { ingredients: [], steps: [] } }

/**
 * Cooking progress lives in memory: leaving the screen drops it. It holds positions in the recipe, so it starts over
 * once the recipe has another version, named by `etag`.
 */
export const useCookingProgress = (etag: string | undefined) => {
  const [mode, setMode] = useState<'consultation' | 'cooking'>('consultation')
  const [progress, setProgress] = useState(NO_PROGRESS)

  return {
    mode,
    progress: progress.etag === etag ? progress.value : NO_PROGRESS.value,
    change: (value: CookingProgress) => {
      setProgress({ etag, value })
    },
    exit: () => {
      setMode('consultation')
    },
    finish: () => {
      setMode('consultation')
      setProgress(NO_PROGRESS)
    },
    start: () => {
      setMode('cooking')
    },
  }
}
