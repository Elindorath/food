import { Icon, Image, opacity, radius, spacing, Text } from '@food/design-system'
import { Pressable, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { RecipeMeta } from './recipe-meta'

import type { Except } from 'type-fest'

import type { RecipeSummary } from './recipe'

const THUMBNAIL_SIZE = 72

export type RecipeRowProps = Except<RecipeSummary, 'id'> & {
  readonly onPress?: () => void;
  readonly testID?: string;
}

/** Compact recipe line in a list: 72 thumbnail, title and time · difficulty · rating. */
export const RecipeRow = ({ testID, imageUrl, onPress, title, ...meta }: RecipeRowProps) => {
  const { theme } = useUnistyles()

  const content = (
    <>
      <View style={styles.thumbnail}>
        {
          imageUrl === undefined
            ? <Icon color={theme.colors.icon.secondary} name="imageOff" size="small" />
            // eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- `Image` sets it on the image it renders
            : <Image accessibilityLabel={title} ratio="1:1" rounded={false} source={{ uri: imageUrl }} />
        }
      </View>
      <View style={styles.texts}>
        <Text numberOfLines={2} variant="bodyStrong">
          {title}
        </Text>
        <RecipeMeta {...meta} />
      </View>
    </>
  )

  if (onPress === undefined) {
    return (
      <View style={styles.row} testID={testID}>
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
          return [styles.row, styles.pressable(pressed)]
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
    row: {
      alignItems: 'center',
      borderBottomColor: theme.colors.border.subtle,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: spacing['3'],
      paddingVertical: spacing['2'],
    },
    texts: {
      flex: 1,
      gap: spacing['1'],
    },
    thumbnail: {
      alignItems: 'center',
      backgroundColor: theme.colors.background.defaultStrong,
      borderRadius: radius.md,
      height: THUMBNAIL_SIZE,
      justifyContent: 'center',
      overflow: 'hidden',
      width: THUMBNAIL_SIZE,
    },
    pressable: (isPressed: boolean) => {
      return {
        _web: {
          '_focus-visible': {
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
