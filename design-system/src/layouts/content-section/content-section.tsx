/**
 * ContentSection layout - Titled block of a screen
 */

import { View } from 'react-native'

import { Divider } from '../../atoms/divider/divider'
import { Text } from '../../atoms/text/text'

import { styles as stylesheet } from './content-section.styles'

import type { ContentSectionProps } from './content-section.types'

export const ContentSection = ({
  testID,
  children,
  divider = false,
  inset = false,
  title,
  titleLevel = 'h5',
}: ContentSectionProps) => {
  const styles = stylesheet.useVariants({ inset })

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.header}>
        <Text accessibilityRole="header" variant={titleLevel}>
          {title}
        </Text>
        {divider && <Divider />}
      </View>
      <View style={styles.content}>
        {children}
      </View>
    </View>
  )
}
