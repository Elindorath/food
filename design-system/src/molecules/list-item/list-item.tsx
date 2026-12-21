/**
 * ListItem component - Row of a list: label, optional caption, value and icons
 */

import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Divider } from '../../atoms/divider/divider'
import { Icon } from '../../atoms/icon/icon'
import { Switch } from '../../atoms/switch/switch'
import { Text } from '../../atoms/text/text'
import type { TextColor } from '../../theme/types'
import type { IconName } from '../../tokens/icons/icons'

import { styles } from './list-item.styles'

import type { ListItemProps, ListItemTone } from './list-item.types'

const toneColorMap: { [key in ListItemTone]: TextColor } = {
  neutral: 'secondary',
  success: 'success',
  warning: 'warning',
}

const toneIconMap: { [key in ListItemTone]: IconName } = {
  neutral: 'info',
  success: 'circleCheck',
  warning: 'circleAlert',
}

export const ListItem = ({
  testID,
  caption,
  children,
  destructive = false,
  leadingIcon,
  onPress,
  showCaptionIcon = false,
  showDivider = false,
  suffix,
  toggle,
  tone = 'neutral',
  trailingIcon,
  value,
}: ListItemProps) => {
  const { theme } = useUnistyles()

  const content = (
    <>
      <View style={styles.row}>
        {
          leadingIcon !== undefined && (
            <Icon
              color={destructive ? theme.colors.icon.error : theme.colors.icon.default}
              name={leadingIcon}
            />
          )
        }
        <View style={styles.text}>
          <Text textColor={destructive ? 'error' : 'primary'}>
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
          (value !== undefined || suffix !== undefined) && (
            <View style={styles.value}>
              {
                value !== undefined && (
                  <Text variant="bodyStrong">
                    {value}
                  </Text>
                )
              }
              {
                suffix !== undefined && (
                  <Text textColor="secondary" variant="bodySmall">
                    {suffix}
                  </Text>
                )
              }
            </View>
          )
        }
        {
          toggle === undefined
            ? (trailingIcon !== undefined && <Icon color={theme.colors.icon.secondary} name={trailingIcon} />)

            : <Switch {...toggle} accessibilityLabel={children} />
        }
      </View>
      {showDivider && <Divider />}
    </>
  )

  if (onPress === undefined) {
    return (
      <View testID={testID}>
        {content}
      </View>
    )
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={trailingIcon === 'check' ? { selected: true } : undefined}
      onPress={
        () => {
          onPress()
        }
      }
      style={
        ({ pressed }) => {
          return styles.pressable(pressed)
        }
      }
      testID={testID}
    >
      {content}
    </Pressable>
  )
}
