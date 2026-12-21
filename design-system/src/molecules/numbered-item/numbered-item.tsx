/**
 * NumberedItem component - Numbered entry of an ordered list, e.g. a recipe step
 */

import { View } from 'react-native'

import { Badge } from '../../atoms/badge/badge'
import { Text } from '../../atoms/text/text'

import { styles } from './numbered-item.styles'

import type { NumberedItemProps } from './numbered-item.types'

export const NumberedItem = ({
  testID,
  caption,
  children,
  number,
}: NumberedItemProps) => {
  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.number}>
        <Badge variant="primary">
          {number}
        </Badge>
      </View>
      <View style={styles.content}>
        <Text>
          {children}
        </Text>
        {
          caption !== undefined && (
            <Text textColor="secondary" variant="caption">
              {caption}
            </Text>
          )
        }
      </View>
    </View>
  )
}
