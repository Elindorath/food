import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { NavigationContainer } from '@react-navigation/native'

import { RootNavigator } from './src/navigation/root-navigator/root-navigator'
import { useNavigationTheme } from './src/navigation/use-navigation-theme'
import { DataProviders } from './src/providers/data-providers'
import { NativeProviders } from './src/providers/native-providers'
import { StartupProviders } from './src/providers/startup-providers'

const App = () => {
  const navigationTheme = useNavigationTheme()

  return (
    <StartupProviders>
      <NativeProviders>
        <DataProviders>
          <NavigationContainer theme={navigationTheme}>
            {/* Inside the container, so sheet content can use navigation. */}
            <BottomSheetModalProvider>
              <RootNavigator />
            </BottomSheetModalProvider>
          </NavigationContainer>
        </DataProviders>
      </NativeProviders>
    </StartupProviders>
  )
}

export { App }
