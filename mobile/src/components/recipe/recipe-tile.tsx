import { Icon, Image, opacity, OverlayBadge, radius, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { Pressable, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { formatRating } from '@/utils/formatters'

import { RecipeMeta } from './recipe-meta'

import type { Except } from 'type-fest'

import type { RecipeSummary } from './recipe'

export type RecipeTileProps = Except<RecipeSummary, 'id'> & {
  readonly onPress?: () => void;
  readonly testID?: string;
}

/** Recipe in a two-column grid: square photo with its rating, title and time · difficulty. */
export const RecipeTile = ({
  testID,
  cookingTime,
  difficulty,
  imageUrl,
  onPress,
  preparationTime,
  rating,
  title,
}: RecipeTileProps) => {
  const { i18n } = useLingui()

  const { theme } = useUnistyles()

  const content = (
    <>
      <View style={styles.media}>
        {
          imageUrl === undefined
            ? <Icon color={theme.colors.icon.secondary} name="imageOff" size="small" />
            // eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- `Image` sets it on the image it renders
            : <Image accessibilityLabel={title} ratio="1:1" rounded={false} source={{ uri: imageUrl }} />
        }
        {
          rating !== undefined && (
            <View style={styles.rating}>
              <OverlayBadge icon="star" iconColor={theme.colors.icon.warning} iconFilled>
                {formatRating(i18n, rating)}
              </OverlayBadge>
            </View>
          )
        }
      </View>
      <View style={styles.texts}>
        <Text numberOfLines={2} variant="bodyStrong">
          {title}
        </Text>
        <RecipeMeta cookingTime={cookingTime} difficulty={difficulty} preparationTime={preparationTime} />
      </View>
    </>
  )

  if (onPress === undefined) {
    return (
      <View style={styles.tile} testID={testID}>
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
          return [styles.tile, styles.pressable(pressed)]
        }
      }
      testID={testID}
    >
      {content}
    </Pressable>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    media: {
      alignItems: 'center',
      aspectRatio: 1,
      backgroundColor: theme.colors.background.defaultStrong,
      borderRadius: radius.lg,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    rating: {
      bottom: spacing['2'],
      position: 'absolute',
      right: spacing['2'],
    },
    texts: {
      gap: spacing['1'],
    },
    tile: {
      gap: spacing['2'],
    },
    pressable: (isPressed: boolean) => {
      return {
        _web: {
          '_focus-visible': {
            borderRadius: radius.lg,
            outlineColor: theme.colors.border.active,
            outlineOffset: 2,
            outlineStyle: 'solid',
            outlineWidth: 2,
          },
          'cursor': 'pointer',
        },
        opacity: isPressed ? opacity.pressed : 1,
      }
    },
  }
})
