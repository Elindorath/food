/**
 * ErrorState component - Icon + Text (message) + Button (retry)
 */

import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Button } from '../../atoms/button/button'
import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'

import { styles } from './error-state.styles'

import type { ErrorStateProps } from './error-state.types'

export const ErrorState = ({
  message,
  onRetry,
  retryLabel,
  title,
  ...props
}: ErrorStateProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()

  return (
    <View style={styles.container} {...props}>
      <Icon color={theme.colors.icon.error} name="circleX" size="xlarge" />
      <View style={styles.texts}>
        <Text align="center" textColor="error" variant="h4">
          {title}
        </Text>
        <Text align="center" textColor="secondary">
          {message}
        </Text>
      </View>
      {
        onRetry && (
          <View style={styles.retry}>
            <Button onPress={onRetry} fullWidth>
              {retryLabel ?? labels.retry}
            </Button>
          </View>
        )
      }
    </View>
  )
}
