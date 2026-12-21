/**
 * Avatar component - User picture, initials or glyph in a circle
 */

import { useState } from 'react'
import { Image, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../icon/icon'
import type { IconSize } from '../icon/icon.types'
import { Text } from '../text/text'
import type { TextVariant } from '../text/text.types'

import { styles as stylesheet } from './avatar.styles'

import type { AvatarProps, AvatarSize } from './avatar.types'

const initialsVariantMap: { [key in AvatarSize]: TextVariant } = {
  large: 'h5',
  medium: 'labelStrong',
  small: 'captionStrong',
}

const iconSizeMap: { [key in AvatarSize]: IconSize } = {
  large: 'medium',
  medium: 'small',
  small: 'small',
}

export const Avatar = ({
  testID,
  accessibilityLabel,
  initials,
  size = 'medium',
  source,
}: AvatarProps) => {
  const { theme } = useUnistyles()
  const [imageFailed, setImageFailed] = useState(false)

  const fallback = (initials === undefined || initials === '') ? 'icon' : 'initials'
  const content = (source === undefined || imageFailed) ? fallback : 'image'

  const styles = stylesheet.useVariants({ content, size })

  return (
    <View
      accessibilityElementsHidden={accessibilityLabel === undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel === undefined ? undefined : 'image'}
      accessible={accessibilityLabel !== undefined}
      importantForAccessibility={accessibilityLabel === undefined ? 'no-hide-descendants' : 'yes'}
      style={styles.container}
      testID={testID}
    >
      {
        content === 'image' && (
          <Image
            onError={
              () => {
                setImageFailed(true)
              }
            }
            resizeMode="cover"
            source={source}
            style={styles.image}
            accessibilityIgnoresInvertColors
          />
        )
      }
      {
        content === 'initials' && (
          <Text textColor="onDefault" variant={initialsVariantMap[size]}>
            {initials}
          </Text>
        )
      }
      {
        content === 'icon'
        && <Icon color={theme.colors.icon.default} name="user" size={iconSizeMap[size]} />
      }
    </View>
  )
}
