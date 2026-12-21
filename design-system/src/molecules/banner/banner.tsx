/**
 * Banner component - Persistent message inside the page
 */

import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Button } from '../../atoms/button/button'
import { Icon } from '../../atoms/icon/icon'
import { IconButton } from '../../atoms/icon-button/icon-button'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'
import type { IconName } from '../../tokens/icons/icons'

import { styles as stylesheet } from './banner.styles'

import type { BannerProps, BannerVariant } from './banner.types'

const statusIconMap: { [key in BannerVariant]: IconName } = {
  error: 'circleX',
  info: 'info',
  success: 'circleCheck',
  warning: 'circleAlert',
}

export const Banner = ({
  testID,
  actionLabel,
  closeLabel,
  message,
  onAction,
  onClose,
  title,
  variant = 'info',
}: BannerProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()
  const isAlert = variant === 'warning' || variant === 'error'

  const styles = stylesheet.useVariants({ hasClose: onClose !== undefined, variant })

  return (
    <View
      accessibilityRole={isAlert ? 'alert' : undefined}
      style={styles.container}
      testID={testID}
    >
      <Icon color={theme.colors.text[variant]} name={statusIconMap[variant]} />
      <View style={styles.texts}>
        {
          title !== undefined && (
            <Text variant="label">
              {title}
            </Text>
          )
        }
        <Text variant="bodySmall">
          {message}
        </Text>
        {
          actionLabel !== undefined && (
            <View style={styles.action}>
              <Button onPress={onAction} size="small" variant="ghost">
                {actionLabel}
              </Button>
            </View>
          )
        }
      </View>
      {
        onClose !== undefined
        && <IconButton accessibilityLabel={closeLabel ?? labels.close} icon="x" onPress={onClose} />
      }
    </View>
  )
}
