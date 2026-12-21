/**
 * EmptyState component - Icon + Text (message) + Button (action)
 */

import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Button } from '../../atoms/button/button'
import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'

import { styles as stylesheet } from './empty-state.styles'

import type { EmptyStateProps } from './empty-state.types'

export const EmptyState = ({
  actionLabel,
  icon = 'search',
  message,
  onAction,
  size = 'page',
  title,
  ...props
}: EmptyStateProps) => {
  const { theme } = useUnistyles()
  const isPage = size === 'page'

  const styles = stylesheet.useVariants({ size })

  return (
    <View style={styles.container} {...props}>
      <Icon
        color={isPage ? theme.colors.icon.tertiary : theme.colors.icon.secondary}
        name={icon}
        size={isPage ? 'xlarge' : 'medium'}
      />
      <View style={styles.texts}>
        <View style={styles.text}>
          <Text align={isPage ? 'center' : 'left'} variant={isPage ? 'h4' : 'bodyStrong'}>
            {title}
          </Text>
          {
            message === undefined
              ? null
              : (
                  <Text
                    align={isPage ? 'center' : 'left'}
                    textColor="secondary"
                    variant={isPage ? 'body' : 'bodySmall'}
                  >
                    {message}
                  </Text>
                )
          }
        </View>
        {
          (actionLabel === undefined || onAction === undefined)
            ? null
            : (
                <View style={styles.action}>
                  <Button
                    fullWidth={isPage}
                    onPress={onAction}
                    size={isPage ? 'medium' : 'small'}
                    variant={isPage ? 'primary' : 'ghost'}
                  >
                    {actionLabel}
                  </Button>
                </View>
              )
        }
      </View>
    </View>
  )
}
