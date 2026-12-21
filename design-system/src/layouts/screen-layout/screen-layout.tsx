/**
 * ScreenLayout layout - Screen with a header, scrolling content and footer actions
 */

import { ScrollView, View } from 'react-native'

import { ButtonGroup } from '../../molecules/button-group/button-group'
import { Header } from '../../organisms/header/header'

import { styles as stylesheet } from './screen-layout.styles'

import type { ScreenLayoutProps } from './screen-layout.types'

export const ScreenLayout = ({
  testID,
  actions,
  bottomInset = 0,
  children,
  header,
  padding = 'default',
  topInset = 0,
}: ScreenLayoutProps) => {
  const styles = stylesheet.useVariants({ edgeToEdge: padding === 'none' })

  return (
    <View style={styles.container(topInset, bottomInset)} testID={testID}>
      {header !== undefined && <Header {...header} />}
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
      >
        {children}
      </ScrollView>
      {
        actions !== undefined && (
          <View style={styles.footer}>
            <ButtonGroup buttons={actions} fullWidth />
          </View>
        )
      }
    </View>
  )
}
