/**
 * SelectableItem component - Option selected among others; checking only changes the box
 */

import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Checkbox } from '../../atoms/checkbox/checkbox'
import { Divider } from '../../atoms/divider/divider'
import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import type { TextColor } from '../../theme/types'
import type { IconName } from '../../tokens/icons/icons'

import { styles } from './selectable-item.styles'

import type { SelectableItemProps, SelectableItemTone } from './selectable-item.types'

const toneColorMap: { [key in SelectableItemTone]: TextColor } = {
  neutral: 'secondary',
  success: 'success',
  warning: 'warning',
}

const toneIconMap: { [key in SelectableItemTone]: IconName } = {
  neutral: 'info',
  success: 'circleCheck',
  warning: 'circleAlert',
}

export const SelectableItem = ({
  testID,
  caption,
  checked,
  children,
  onChange,
  showCaptionIcon = false,
  showDivider = false,
  tone = 'neutral',
  value,
}: SelectableItemProps) => {
  const { theme } = useUnistyles()

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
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
          <Text>
            {children}
          </Text>
          {
            caption !== undefined && (
              <View style={styles.caption}>
                {
                  showCaptionIcon && (
                    <Icon
                      color={theme.colors.text[toneColorMap[tone]]}
                      name={toneIconMap[tone]}
                      size="small"
                    />
                  )
                }
                <Text textColor={toneColorMap[tone]} variant="caption">
                  {caption}
                </Text>
              </View>
            )
          }
        </View>
        {
          value !== undefined && (
            <Text variant="labelStrong">
              {value}
            </Text>
          )
        }
      </View>
      {showDivider && <Divider />}
    </Pressable>
  )
}
