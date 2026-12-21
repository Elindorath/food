/**
 * TabBarItem component - One destination of the TabBar
 */

import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'

import { styles as stylesheet } from './tab-bar.styles'

import type { TabBarItemProps } from './tab-bar.types'

export const TabBarItem = ({
  testID,
  accessibilityLabel,
  active = false,
  icon,
  label,
  onPress,
}: TabBarItemProps) => {
  const { theme } = useUnistyles()

  const styles = stylesheet.useVariants({ active })

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={
        () => {
          onPress?.()
        }
      }
      style={
        ({ pressed }) => {
          return styles.item(pressed)
        }
      }
      testID={testID}
    >
      <View style={styles.indicator}>
        <Icon
          color={active ? theme.colors.icon.onDefault : theme.colors.icon.secondary}
          name={icon}
        />
        <Text textColor={active ? 'onDefault' : 'secondary'} variant={active ? 'captionStrong' : 'caption'}>
          {label}
        </Text>
      </View>
    </Pressable>
  )
}
