import { createContext, use } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { EdgeInsets } from 'react-native-safe-area-context'

/** The insets of the window, for the sheets opened above the tab bar. */
const SheetInsetsContext = createContext<EdgeInsets | undefined>(undefined)

SheetInsetsContext.displayName = 'SheetInsetsContext'

/** Insets of a sheet: it covers the tab bar, unlike the screen that opens it. */
const useSheetInsets = () => {
  const insets = useSafeAreaInsets()

  return use(SheetInsetsContext) ?? insets
}

export { SheetInsetsContext, useSheetInsets }
