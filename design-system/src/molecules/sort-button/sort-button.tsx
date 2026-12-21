/**
 * SortButton component - Current sort order; opens the sort options
 */

import { Pressable } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'

import { styles } from './sort-button.styles'

import type { SortButtonProps } from './sort-button.types'

export const SortButton = ({
  testID,
  accessibilityLabel,
  onPress,
  prefix,
  value,
}: SortButtonProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? labels.sortBy(value)}
      accessibilityRole="button"
      onPress={
        () => {
          onPress?.()
        }
      }
      style={
        ({ pressed }) => {
          return styles.container(pressed)
        }
      }
      testID={testID}
    >
      <Text textColor="secondary" variant="caption">
        {prefix ?? labels.sortPrefix}
      </Text>
      <Text variant="labelStrong">
        {value}
      </Text>
      <Icon color={theme.colors.icon.default} name="chevronDown" size="small" />
    </Pressable>
  )
}
