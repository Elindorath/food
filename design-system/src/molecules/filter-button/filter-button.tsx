/**
 * FilterButton component - Opens the filters; shows how many are active
 */

import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import { half } from '../../technical/half/half'
import { useLabels } from '../../technical/labels/labels'
import { size } from '../../tokens/size/size'

import { styles as stylesheet } from './filter-button.styles'

import type { FilterButtonProps } from './filter-button.types'

// Extends the 32 px button to the 44 px touch target.
const HIT_SLOP = half(size.touchTarget - size.control.sm)

export const FilterButton = ({
  testID,
  accessibilityLabel,
  children,
  count = 0,
  onPress,
}: FilterButtonProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()
  const isActive = count > 0
  const text = children ?? labels.filters
  const defaultLabel = isActive ? labels.activeFilters(text, count) : text

  const styles = stylesheet.useVariants({ active: isActive })

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? defaultLabel}
      accessibilityRole="button"
      hitSlop={{ bottom: HIT_SLOP, top: HIT_SLOP }}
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
      <Icon
        color={isActive ? theme.colors.icon.onDefault : theme.colors.icon.default}
        name="slidersHorizontal"
        size="small"
      />
      <Text textColor={isActive ? 'onDefault' : 'primary'} variant={isActive ? 'labelStrong' : 'label'}>
        {text}
      </Text>
      {
        isActive && (
          <View style={styles.count}>
            <Text variant="captionStrong">
              {String(count)}
            </Text>
          </View>
        )
      }
    </Pressable>
  )
}
