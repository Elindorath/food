/**
 * SegmentedControl component - One choice among 2 to 5 options of the same scale or view
 */

import { Pressable, View } from 'react-native'

import { Text } from '../../atoms/text/text'

import { styles } from './segmented-control.styles'

import type { SegmentedControlProps } from './segmented-control.types'

export const SegmentedControl = <T extends string>({
  testID,
  accessibilityLabel,
  onChange,
  options,
  value,
}: SegmentedControlProps<T>) => {
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="tablist"
      style={styles.container}
      testID={testID}
    >
      {
        options.map((option) => {
          const isActive = option.value === value

          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              key={option.value}
              onPress={
                () => {
                  onChange(option.value)
                }
              }
              style={
                ({ pressed }) => {
                  return styles.segment(isActive, pressed)
                }
              }
            >
              <Text
                numberOfLines={1}
                textColor={isActive ? 'onDefault' : 'secondary'}
                variant={isActive ? 'labelStrong' : 'label'}
              >
                {option.label}
              </Text>
            </Pressable>
          )
        })
      }
    </View>
  )
}
