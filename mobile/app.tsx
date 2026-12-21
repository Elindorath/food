import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { NavigationContainer } from '@react-navigation/native'
import { StatusBar } from 'expo-status-bar'

import { RootNavigator } from './src/navigation/root-navigator/root-navigator'
import { DataProviders } from './src/providers/data-providers'
import { NativeProviders } from './src/providers/native-providers'
import { StartupProviders } from './src/providers/startup-providers'

const App = () => {
  return (
    <StartupProviders>
      <NativeProviders>
        <DataProviders>
          <NavigationContainer>
            {/* Inside the container, so sheet content can use navigation. */}
            <BottomSheetModalProvider>
              <RootNavigator />
            </BottomSheetModalProvider>
          </NavigationContainer>
          <StatusBar style="auto" />
        </DataProviders>
      </NativeProviders>
    </StartupProviders>
  )
}

export { App }
