/**
 * Rating component - 5 glyphs for a rating or a difficulty, displayed or entered
 */

import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import type { IconSize } from '../../atoms/icon/icon.types'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'

import { styles as stylesheet } from './rating.styles'

import type { RatingProps, RatingSize } from './rating.types'

const MAX = 5
const VALUES = Array.from({ length: MAX }, (_, position) => {
  return position + 1
})

const iconSizeMap: { [key in RatingSize]: IconSize } = {
  large: 'large',
  medium: 'medium',
  small: 'small',
}

export const Rating = ({
  testID,
  accessibilityLabel,
  glyph = 'star',
  label,
  onChange,
  size = 'medium',
  value,
}: RatingProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()
  const filledCount = Math.min(MAX, Math.max(0, Math.round(value)))
  const isInput = size === 'large'
  const a11yLabel = accessibilityLabel ?? labels.rating(label ?? String(filledCount), MAX)

  const styles = stylesheet.useVariants({ size })

  const renderGlyph = (index: number) => {
    return (
      <Icon
        color={index <= filledCount ? theme.colors.icon.warning : theme.colors.icon.secondary}
        filled={index <= filledCount}
        name={glyph}
        size={iconSizeMap[size]}
      />
    )
  }

  if (isInput) {
    return (
      <View
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="adjustable"
        accessibilityValue={{ max: MAX, min: 0, now: filledCount }}
        onAccessibilityAction={
          ({ nativeEvent }) => {
            const delta = nativeEvent.actionName === 'increment' ? 1 : -1

            onChange?.(Math.min(MAX, Math.max(0, filledCount + delta)))
          }
        }
        style={[styles.container, styles.glyphs]}
        testID={testID}
        accessible
      >
        {
          VALUES.map((index) => {
            return (
              <Pressable
                accessibilityRole="button"
                key={index}
                onPress={
                  () => {
                    return onChange?.(index)
                  }
                }
                style={
                  ({ pressed }) => {
                    return styles.cell(pressed)
                  }
                }
              >
                {renderGlyph(index)}
              </Pressable>
            )
          })
        }
      </View>
    )
  }

  return (
    <View accessibilityLabel={a11yLabel} style={styles.container} testID={testID} accessible>
      <View style={styles.glyphs}>
        {
          VALUES.map((index) => {
            return (
              <View key={index}>
                {renderGlyph(index)}
              </View>
            )
          })
        }
      </View>
      {
        label !== undefined && (
          <Text textColor="secondary" variant={size === 'small' ? 'bodySmall' : 'body'}>
            {label}
          </Text>
        )
      }
    </View>
  )
}
