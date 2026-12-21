import { Icon, IconButton, Image, opacity, radius, spacing, Text } from '@food/design-system'
import { msg, plural, select } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { Pressable, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { formatTime } from '@/utils/formatters'

import { mealLabel } from './planning'

import type { I18n } from '@lingui/core'

import type { Meal } from './planning'

type MealRowProps = Omit<MealSlotMeal, 'id'> & { readonly meal: Meal; }

type MealSlotMeal = {
  readonly id: string;
  readonly recipe: MealSlotRecipe;
  readonly onActions?: () => void;
  readonly onPress?: () => void;
}

type MealSlotProps = {
  readonly meal: Meal;

  /** In the order they are shown; the slot only offers to add one when there is none. */
  readonly meals?: MealSlotMeal[];

  readonly onAdd?: () => void;
  readonly testID?: string;
}

type MealSlotRecipe = {
  servings: number;
  title: string;

  /** The recipe was deleted: the meal keeps it, without its photo. */
  archived?: boolean;
  imageUrl?: string;

  /** Preparation and cooking, in minutes. */
  totalTime?: number;
}

const formatMeta = (i18n: I18n, { archived = false, servings, totalTime }: MealSlotRecipe) => {
  return [
    ...(archived ? [i18n._(msg`Recette archivée`)] : []),
    i18n._(msg`${plural(servings, { one: '# portion', other: '# portions' })}`),
    ...((totalTime === undefined || archived) ? [] : [formatTime(i18n, totalTime)]),
  ].join(' · ')
}

const MealRow = ({ meal, onActions, onPress, recipe }: MealRowProps) => {
  const { theme } = useUnistyles()
  const { i18n, t } = useLingui()
  const mealName = mealLabel(i18n, meal)
  const { title } = recipe
  const meta = formatMeta(i18n, recipe)

  return (
    <Pressable
      accessibilityLabel={t`${mealName} : ${title}, ${meta}`}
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
          (recipe.imageUrl === undefined || recipe.archived === true)
            ? <Icon color={theme.colors.icon.secondary} name="imageOff" size="small" />
            // eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- `Image` sets it on the image it renders
            : <Image accessibilityLabel={title} rounded={false} source={{ uri: recipe.imageUrl }} style={styles.photo} />
        }
      </View>
      <View style={styles.text}>
        <Text numberOfLines={1} textColor={recipe.archived === true ? 'secondary' : undefined} variant="bodyStrong">
          {title}
        </Text>
        <Text textColor="secondary" variant="caption">
          {meta}
        </Text>
      </View>
      {
        onActions !== undefined && (
          <IconButton
            accessibilityLabel={t`Actions sur ${title}`}
            icon="ellipsis"
            onPress={onActions}
          />
        )
      }
    </Pressable>
  )
}

/** Lunch or dinner of a day: its planned recipes, then a dashed button to add one. */
const MealSlot = ({ testID, meal, meals = [], onAdd }: MealSlotProps) => {
  const { theme } = useUnistyles()
  const { i18n, t } = useLingui()
  const isEmpty = meals.length === 0

  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.meal}>
        <Text textColor="secondary" variant="captionStrong">
          {mealLabel(i18n, meal)}
        </Text>
      </View>
      <View style={styles.meals}>
        {
          meals.map((planned) => {
            return <MealRow key={planned.id} meal={meal} onActions={planned.onActions} onPress={planned.onPress} recipe={planned.recipe} />
          })
        }
        {
          (isEmpty || onAdd !== undefined) && (
            <Pressable
              accessibilityLabel={
                t({
                  message: select(meal, { dinner: 'Ajouter un repas le soir', lunch: 'Ajouter un repas le midi', other: 'Ajouter un repas' }),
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
                  return [styles.slot, dashedButtonStyles.add(isEmpty), pressed && styles.pressed]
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
        }
      </View>
    </View>
  )
}

const ADD_HEIGHT = 40
const MEAL_WIDTH = 36
const SLOT_HEIGHT = 64
const THUMB_SIZE = 48

const styles = StyleSheet.create((theme) => {
  return {
    filled: {
      backgroundColor: theme.colors.background.surface,
      gap: spacing['3'],
      padding: spacing['2'],
    },
    meal: {
      height: SLOT_HEIGHT,
      justifyContent: 'center',
      width: MEAL_WIDTH,
    },
    meals: {
      flex: 1,
      gap: spacing['2'],
    },
    photo: {
      height: THUMB_SIZE,
      width: THUMB_SIZE,
    },
    pressed: {
      opacity: opacity.pressed,
    },
    row: {
      alignItems: 'flex-start',
      flexDirection: 'row',
      gap: spacing['3'],
    },
    slot: {
      alignItems: 'center',
      borderRadius: radius.md,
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

const dashedButtonStyles = StyleSheet.create((theme) => {
  return {
    add: (isAlone: boolean) => {
      return {
        borderColor: theme.colors.border.default,
        borderStyle: 'dashed',
        borderWidth: 1,
        gap: spacing['2'],
        height: isAlone ? SLOT_HEIGHT : ADD_HEIGHT,
        justifyContent: 'center',
      }
    },
  }
})

export { MealSlot }
export type { MealSlotMeal, MealSlotProps, MealSlotRecipe }
