import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import type { ReactNode } from 'react'

/** The gesture, safe area and keyboard handling that the screens rely on. */
const NativeProviders = ({ children }: { readonly children: ReactNode; }) => {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <KeyboardProvider>
          {children}
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
})

export { NativeProviders }
