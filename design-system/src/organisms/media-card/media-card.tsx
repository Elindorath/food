/**
 * MediaCard component - Card with a full-width picture, texts, meta and footer
 */

import { Pressable, View } from 'react-native'

import { Image } from '../../atoms/image/image'
import { Text } from '../../atoms/text/text'

import { styles } from './media-card.styles'

import type { MediaCardProps } from './media-card.types'

export const MediaCard = ({
  testID,
  description,
  footer,
  media,
  meta,
  onPress,
  title,
}: MediaCardProps) => {
  const content = (
    <View style={styles.clip}>
      {
        media !== undefined && (
          // eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- `Image` sets it on the image it renders
          <Image
            accessibilityLabel={media.accessibilityLabel}
            rounded={false}
            source={media.source}
            style={styles.media}
          />
        )
      }
      <View style={styles.body}>
        <View style={styles.texts}>
          <Text variant="h4">
            {title}
          </Text>
          {
            description !== undefined
            && (
              <Text numberOfLines={2} textColor="secondary" variant="bodySmall">
                {description}
              </Text>
            )
          }
        </View>
        {
          meta !== undefined && (
            <View style={styles.meta}>
              {meta}
            </View>
          )
        }
        {
          footer !== undefined && (
            <View style={styles.footer}>
              {footer}
            </View>
          )
        }
      </View>
    </View>
  )

  if (onPress === undefined) {
    return (
      <View style={styles.card} testID={testID}>
        {content}
      </View>
    )
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={
        () => {
          onPress()
        }
      }
      style={
        ({ pressed }) => {
          return [styles.card, styles.pressable(pressed)]
        }
      }
      testID={testID}
    >
      {content}
    </Pressable>
  )
}
