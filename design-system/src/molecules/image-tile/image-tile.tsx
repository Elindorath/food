/**
 * ImageTile component - Pressable photo tile with its label on a frosted badge
 */

import { Image as RNImage, Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { OverlayBadge } from '../../atoms/overlay-badge/overlay-badge'

import { styles } from './image-tile.styles'

import type { ImageTileProps } from './image-tile.types'

export const ImageTile = ({
  testID,
  label,
  onPress,
  source,
}: ImageTileProps) => {
  const { theme } = useUnistyles()

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={
        () => {
          onPress?.()
        }
      }
      style={
        ({ pressed }) => {
          return styles.container(pressed)
        }
      }
      testID={testID}
    >
      {
        source === undefined
          ? (
              <View style={styles.noPhoto}>
                <Icon color={theme.colors.icon.secondary} name="imageOff" />
              </View>
            )
          : <RNImage resizeMode="cover" source={source} style={styles.photo} accessibilityIgnoresInvertColors />
      }
      <View style={styles.label}>
        <OverlayBadge>
          {label}
        </OverlayBadge>
      </View>
    </Pressable>
  )
}
