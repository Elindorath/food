import { Icon, Image, opacity, radius, spacing, Text } from '@food/design-system'
import { plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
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

/** Compact recipe line in a list: 72 thumbnail, title, time · difficulty · rating, and the missing ingredients when known. */
export const RecipeRow = ({ testID, imageUrl, missingIngredientCount, onPress, title, ...meta }: RecipeRowProps) => {
  const { theme } = useUnistyles()
  const { t } = useLingui()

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
        {
          missingIngredientCount !== undefined && (
            <Text textColor="secondary" variant="caption">
              {
                missingIngredientCount === 0
                  ? t`Rien ne manque`
                  : t`${plural(missingIngredientCount, { one: 'Il manque # ingrédient', other: 'Il manque # ingrédients' })}`
              }
            </Text>
          )
        }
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
