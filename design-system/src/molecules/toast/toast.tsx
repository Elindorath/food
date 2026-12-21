/**
 * Toast component - Short, non-blocking feedback
 *
 * Positioned by the screen, at the bottom above the TabBar.
 */

import { useEffect } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Button } from '../../atoms/button/button'
import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import type { IconName } from '../../tokens/icons/icons'

import { styles as stylesheet } from './toast.styles'

import type { ToastProps, ToastVariant } from './toast.types'

const statusIconMap: { [key in ToastVariant]: IconName } = {
  error: 'circleX',
  info: 'info',
  success: 'circleCheck',
  warning: 'circleAlert',
}

// In milliseconds
const DEFAULT_DURATION = 4_000

export const Toast = ({
  testID,
  actionLabel,
  duration = DEFAULT_DURATION,
  message,
  onAction,
  onDismiss,
  variant = 'info',
}: ToastProps) => {
  const { theme } = useUnistyles()

  const styles = stylesheet.useVariants({ variant })

  // iOS ignores accessibilityLiveRegion, so the message is also announced explicitly.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message)
  }, [message])

  useEffect(() => {
    if (onDismiss === undefined) {
      return undefined
    }

    const timeout = setTimeout(onDismiss, duration)

    return () => {
      clearTimeout(timeout)
    }
  }, [duration, onDismiss])

  return (
    <View accessibilityLiveRegion="polite" style={styles.container} testID={testID}>
      <Icon color={theme.colors.text[variant]} name={statusIconMap[variant]} />
      <View style={styles.message}>
        <Text variant="bodySmall">
          {message}
        </Text>
      </View>
      {
        actionLabel !== undefined && (
          <Button onPress={onAction} size="small" variant="ghost">
            {actionLabel}
          </Button>
        )
      }
    </View>
  )
}
