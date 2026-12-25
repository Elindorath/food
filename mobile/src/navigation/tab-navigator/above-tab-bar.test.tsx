import { BottomSheet } from '@food/design-system'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'
import { describe, expect, it, vi } from 'vitest'

import { useSheetInsets } from '@/hooks/use-sheet-insets'
import { renderHook } from '@/test-utilities'

import { stubEmptyHomeApi } from '../home-route/home-stub'
import { renderNavigator, tabState } from '../render-navigator'

import { AboveTabBar } from './above-tab-bar'

import type { ReactNode } from 'react'

const INSETS = { bottom: 34, left: 0, right: 0, top: 62 }

vi.mock(import('@food/design-system'), { spy: true })

describe(AboveTabBar, () => {
  it('should leave the bottom inset to the tab bar, except for the sheets', async () => {
    expect.assertions(1)

    const { result } = await renderHook(() => {
      return { screen: useSafeAreaInsets(), sheet: useSheetInsets() }
    }, {
      wrapper: ({ children }: { readonly children: ReactNode; }) => {
        return (
          <SafeAreaInsetsContext value={INSETS}>
            <AboveTabBar>
              {children}
            </AboveTabBar>
          </SafeAreaInsetsContext>
        )
      },
    })

    expect(result.current).toStrictEqual({ screen: { ...INSETS, bottom: 0 }, sheet: INSETS })
  })

  it.for([
    { name: 'the home', state: tabState('home') },
    { name: 'the reminders', state: tabState('home', 'homeRoot', 'account', 'reminders') },
    { name: 'the search', state: tabState('recipes', 'recipeList', 'search') },
    { name: 'the planning', state: tabState('planning') },
    { name: 'the shopping list', state: tabState('shoppingList') },
    { name: 'the stock', state: tabState('inventory') },
  ])('should keep the content of the sheets of $name above the home indicator', async ({ state }) => {
    expect.assertions(2)

    stubEmptyHomeApi()
    vi.mocked(BottomSheet).mockClear()

    await renderNavigator({ initialState: state, insets: INSETS })

    const insets = vi.mocked(BottomSheet).mock.calls.map(([{ bottomInset, topInset }]) => {
      return { bottom: bottomInset, top: topInset }
    })

    expect(insets).not.toHaveLength(0)
    expect(insets).toStrictEqual(insets.map(() => {
      return { bottom: INSETS.bottom, top: INSETS.top }
    }))
  })
})
