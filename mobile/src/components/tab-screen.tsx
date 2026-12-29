import { Header, ScreenLayout, spacing } from '@food/design-system'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { LoadError } from './load-error'

import type { ReactNode } from 'react'

import type { LoadErrorProps } from './load-error'

type TabErrorScreenProps = Pick<TabScreenProps, 'testID' | 'title'> & {
  readonly error: LoadErrorProps;

  /** Between the header and the error. */
  readonly controls?: ReactNode;
}

type TabScreenProps = {
  readonly children: ReactNode;

  /** Sheets and toasts, over the content. */
  readonly overlays: ReactNode;
  readonly title: string;
  readonly testID?: string;
}

/** Main screen of a tab whose data could not be loaded. */
const TabErrorScreen = ({ testID, controls, error, title }: TabErrorScreenProps) => {
  const insets = useSafeAreaInsets()

  return (
    <View style={styles.errorScreen(insets.top)} testID={testID}>
      <Header title={title} />
      {
        controls !== undefined && (
          <View style={styles.controls}>
            {controls}
          </View>
        )
      }
      <View style={styles.error}>
        <LoadError {...error} />
      </View>
    </View>
  )
}

/** Main screen of a tab. */
const TabScreen = ({ testID, children, overlays, title }: TabScreenProps) => {
  const insets = useSafeAreaInsets()

  return (
    <View style={styles.screen} testID={testID}>
      <ScreenLayout bottomInset={insets.bottom} header={{ title }} topInset={insets.top}>
        {children}
      </ScreenLayout>
      {overlays}
    </View>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    controls: {
      padding: spacing['4'],
    },
    error: {
      flex: 1,
      justifyContent: 'center',
    },
    screen: {
      flex: 1,
    },
    errorScreen: (topInset: number) => {
      return {
        backgroundColor: theme.colors.background.default,
        flex: 1,
        paddingTop: topInset,
      }
    },
  }
})

export { TabErrorScreen, TabScreen }
