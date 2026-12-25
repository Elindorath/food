import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'

import { SheetInsetsContext } from '@/hooks/use-sheet-insets'

import type { ReactNode } from 'react'

/** The tab bar already covers the bottom safe area, so the screens above it get none; their sheets, which cover it, get it whole. */
export const AboveTabBar = ({ children }: { readonly children: ReactNode; }) => {
  const insets = useSafeAreaInsets()

  return (
    <SheetInsetsContext value={insets}>
      <SafeAreaInsetsContext value={{ ...insets, bottom: 0 }}>
        {children}
      </SafeAreaInsetsContext>
    </SheetInsetsContext>
  )
}
