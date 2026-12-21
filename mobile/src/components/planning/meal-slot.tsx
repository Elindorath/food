import { Icon, IconButton, Image, opacity, radius, spacing, Text } from '@food/design-system'
import { msg, plural, select } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { Pressable, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { formatTime } from '@/utils/formatters'

import { mealLabel } from './planning'

import type { I18n } from '@lingui/core'

import type { Meal } from './planning'

type MealSlotProps = {
  readonly meal: Meal;

  readonly onActions?: () => void;
  readonly onAdd?: () => void;
  readonly onPress?: () => void;

  /** Leaves the slot empty when undefined. */
  readonly recipe?: MealSlotRecipe;
  readonly testID?: string;
}

type MealSlotRecipe = {
  servings: number;
  title: string;
  imageUrl?: string;

  /** Preparation and cooking, in minutes. */
  totalTime?: number;
}

const formatMeta = (i18n: I18n, { servings, totalTime }: MealSlotRecipe) => {
  return [
    i18n._(msg`${plural(servings, { one: '# portion', other: '# portions' })}`),
    ...(totalTime === undefined ? [] : [formatTime(i18n, totalTime)]),
  ].join(' · ')
}

/** Lunch or dinner of a day: the planned recipe, or a dashed slot to add one. */
const MealSlot = ({ testID, meal, onActions, onAdd, onPress, recipe }: MealSlotProps) => {
  const { theme } = useUnistyles()
  const { i18n, t } = useLingui()
  const mealName = mealLabel(i18n, meal)

  const describe = (slotRecipe: MealSlotRecipe) => {
    const { title } = slotRecipe
    const meta = formatMeta(i18n, slotRecipe)

    return t`${mealName} : ${title}, ${meta}`
  }

  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.meal}>
        <Text textColor="secondary" variant="captionStrong">
          {mealName}
        </Text>
      </View>
      {
        recipe === undefined
          ? (
              <Pressable
                accessibilityLabel={
                  t({
                    message: select(meal, { dinner: 'Ajouter le repas du soir', lunch: 'Ajouter le repas du midi', other: 'Ajouter un repas' }),
                  })
                }
                accessibilityRole="button"
                onPress={
                  () => {
                    onAdd?.()
                  }
                }
                style={
                  ({ pressed }) => {
                    return [styles.slot, styles.empty, pressed && styles.pressed]
                  }
                }
              >
                <Icon color={theme.colors.icon.secondary} name="plus" size="small" />
                <Text textColor="secondary" variant="label">
                  <Trans>
                    {'Ajouter'}
                  </Trans>
                </Text>
              </Pressable>
            )
          : (
              <Pressable
                accessibilityLabel={describe(recipe)}
                accessibilityRole="button"
                onPress={
                  () => {
                    onPress?.()
                  }
                }
                style={
                  ({ pressed }) => {
                    return [styles.slot, styles.filled, pressed && styles.pressed]
                  }
                }
              >
                <View style={styles.thumb}>
                  {
                    recipe.imageUrl === undefined
                      ? <Icon color={theme.colors.icon.secondary} name="imageOff" size="small" />
                      // eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- `Image` sets it on the image it renders
                      : <Image accessibilityLabel={recipe.title} rounded={false} source={{ uri: recipe.imageUrl }} style={styles.photo} />
                  }
                </View>
                <View style={styles.text}>
                  <Text numberOfLines={1} variant="bodyStrong">
                    {recipe.title}
                  </Text>
                  <Text textColor="secondary" variant="caption">
                    {formatMeta(i18n, recipe)}
                  </Text>
                </View>
                {
                  onActions !== undefined && (
                    <IconButton
                      accessibilityLabel={
                        t({
                          message: select(meal, { dinner: 'Actions sur le repas du soir', lunch: 'Actions sur le repas du midi', other: 'Actions sur le repas' }),
                        })
                      }
                      icon="ellipsis"
                      onPress={onActions}
                    />
                  )
                }
              </Pressable>
            )
      }
    </View>
  )
}

const MEAL_WIDTH = 36
const SLOT_HEIGHT = 64
const THUMB_SIZE = 48

const styles = StyleSheet.create((theme) => {
  return {
    empty: {
      borderColor: theme.colors.border.default,
      borderStyle: 'dashed',
      borderWidth: 1,
      gap: spacing['2'],
      justifyContent: 'center',
    },
    filled: {
      backgroundColor: theme.colors.background.surface,
      gap: spacing['3'],
      padding: spacing['2'],
    },
    meal: {
      width: MEAL_WIDTH,
    },
    photo: {
      height: THUMB_SIZE,
      width: THUMB_SIZE,
    },
    pressed: {
      opacity: opacity.pressed,
    },
    row: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['3'],
    },
    slot: {
      alignItems: 'center',
      borderRadius: radius.md,
      flex: 1,
      flexDirection: 'row',
      height: SLOT_HEIGHT,
    },
    text: {
      flex: 1,
    },
    thumb: {
      alignItems: 'center',
      backgroundColor: theme.colors.background.defaultStrong,
      borderRadius: radius.md,
      height: THUMB_SIZE,
      justifyContent: 'center',
      overflow: 'hidden',
      width: THUMB_SIZE,
    },
  }
})

export { MealSlot }
export type { MealSlotProps, MealSlotRecipe }
