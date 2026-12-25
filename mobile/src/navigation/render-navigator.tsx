import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { NavigationContainer } from '@react-navigation/native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'

import { SettingsProvider } from '@/account/settings'
import { render } from '@/test-utilities'

import { RootNavigator } from './root-navigator/root-navigator'

import type { InitialState } from '@react-navigation/native'
import type { EdgeInsets } from 'react-native-safe-area-context'

type RenderNavigatorOptions = {
  initialState?: InitialState;
  insets?: EdgeInsets;
  queryClient?: QueryClient;
}

const NO_INSETS = { bottom: 0, left: 0, right: 0, top: 0 }

const createQueryClient = () => {
  return new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
}

/** The app's navigators, on `initialState` or on the home. */
const renderNavigator = async ({ initialState, insets = NO_INSETS, queryClient = createQueryClient() }: RenderNavigatorOptions = {}) => {
  await render(
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <NavigationContainer initialState={initialState}>
          <SafeAreaInsetsContext value={insets}>
            <BottomSheetModalProvider>
              <RootNavigator />
            </BottomSheetModalProvider>
          </SafeAreaInsetsContext>
        </NavigationContainer>
      </SettingsProvider>
    </QueryClientProvider>,
  )
}

/** The tab navigator on `tab`, whose stack, if any, holds `routes`. */
const tabState = (tab: string, ...routes: string[]): InitialState => {
  return {
    routes: [{
      name: 'tabs',
      state: {
        routes: [{
          name: tab,
          ...(routes.length > 0 && {
            state: {
              routes: routes.map((name) => {
                return { name }
              }),
            },
          }),
        }],
      },
    }],
  }
}

export { createQueryClient, renderNavigator, tabState }
