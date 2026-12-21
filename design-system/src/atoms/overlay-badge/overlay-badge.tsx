/**
 * OverlayBadge component - Non-interactive pill laid over a photo
 */

import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { FrostBackground } from '../frost-background/frost-background'
import { Icon } from '../icon/icon'
import { Text } from '../text/text'

import { styles } from './overlay-badge.styles'

import type { OverlayBadgeProps } from './overlay-badge.types'

export const OverlayBadge = ({
  testID,
  children,
  icon,
  iconColor,
  iconFilled = false,
}: OverlayBadgeProps) => {
  const { theme } = useUnistyles()

  return (
    <View style={styles.container} testID={testID}>
      <FrostBackground />
      {
        icon !== undefined && (
          <Icon
            color={iconColor ?? theme.colors.icon.onDefault}
            filled={iconFilled}
            name={icon}
            size="small"
          />
        )
      }
      <Text textColor="onDefault" variant="labelStrong">
        {children}
      </Text>
    </View>
  )
}
