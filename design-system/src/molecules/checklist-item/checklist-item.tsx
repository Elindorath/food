/**
 * ChecklistItem component - Task the cook ticks off; done tasks recede
 */

import { Pressable, View } from 'react-native'

import { Checkbox } from '../../atoms/checkbox/checkbox'
import { Divider } from '../../atoms/divider/divider'
import { Text } from '../../atoms/text/text'

import { styles } from './checklist-item.styles'

import type { ChecklistItemProps } from './checklist-item.types'

export const ChecklistItem = ({
  testID,
  caption,
  checked,
  children,
  longPressLabel,
  onChange,
  onLongPress,
  showDivider = false,
  value,
}: ChecklistItemProps) => {
  return (
    <Pressable
      accessibilityActions={(onLongPress && longPressLabel !== undefined) ? [{ name: 'longpress', label: longPressLabel }] : undefined}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onAccessibilityAction={
        ({ nativeEvent }) => {
          if (nativeEvent.actionName === 'longpress') {
            onLongPress?.()
          }
        }
      }
      onLongPress={
        () => {
          onLongPress?.()
        }
      }
      onPress={
        () => {
          return onChange?.(!checked)
        }
      }
      style={
        ({ pressed }) => {
          return styles.container(pressed)
        }
      }
      testID={testID}
    >
      <View style={styles.row}>
        {/* The row carries the role and state. */}
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Checkbox checked={checked} />
        </View>
        <View style={styles.content}>
          <Text textColor={checked ? 'tertiary' : 'primary'}>
            {children}
          </Text>
          {
            caption !== undefined
            && (
              <Text textColor={checked ? 'tertiary' : 'secondary'} variant="caption">
                {caption}
              </Text>
            )
          }
        </View>
        {
          value !== undefined
          && (
            <Text textColor={checked ? 'tertiary' : 'primary'} variant="labelStrong">
              {value}
            </Text>
          )
        }
      </View>
      {showDivider && <Divider />}
    </Pressable>
  )
}
