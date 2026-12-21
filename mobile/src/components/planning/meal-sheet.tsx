import { BottomSheet, Icon, ListItem, SegmentedControl, spacing, Stepper, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { RecipeRow } from '@/components/recipe/recipe-row'
import { formatLongDate } from '@/utils/formatters'

import { formatShortSlot, formatSlot, mealLabel, MEALS, startOfWeek, weekDays } from './planning'

import type { Meal, PlannedMeal, PlannedMealChange, Slot } from './planning'

export type MealSheetProps = {
  readonly onChange: (change: PlannedMealChange) => void;
  readonly onDismiss: () => void;
  readonly onRemove: () => void;
  readonly visible: boolean;
  readonly bottomInset?: number;

  /** Kept while the sheet closes. */
  readonly meal?: PlannedMeal;
  readonly onOpenRecipe?: (recipeId: string) => void;
  readonly topInset?: number;
}

type MealActionsProps = {
  readonly meal: PlannedMeal;
  readonly onChange: (change: PlannedMealChange) => void;
  readonly onChangeDay: () => void;
  readonly onRemove: () => void;
  readonly onOpenRecipe?: (recipeId: string) => void;
}

type MealDayPickerProps = {
  readonly meal: PlannedMeal;
  readonly onChoose: (slot: Slot) => void;
}

type Step = 'actions' | 'day'

const MIN_SERVINGS = 1

/** Actions on a planned meal; « Changer de jour » opens in the same sheet. */
export const MealSheet = ({ bottomInset, meal, onChange, onDismiss, onOpenRecipe, onRemove, topInset, visible }: MealSheetProps) => {
  const { i18n, t } = useLingui()
  const [step, setStep] = useState<Step>('actions')

  const close = () => {
    setStep('actions')
    onDismiss()
  }

  const renderStep = (current: PlannedMeal) => {
    if (step === 'day') {
      return (
        <MealDayPicker
          meal={current}
          onChoose={
            (slot) => {
              onChange(slot)
              setStep('actions')
            }
          }
        />
      )
    }

    return (
      <MealActions
        meal={current}
        onChange={onChange}
        onChangeDay={
          () => {
            setStep('day')
          }
        }
        onOpenRecipe={onOpenRecipe}
        onRemove={onRemove}
      />
    )
  }

  return (
    <BottomSheet
      bottomInset={bottomInset}
      onBack={
        step === 'day'
          ? () => {
              setStep('actions')
            }
          : undefined
      }
      onDismiss={close}
      title={step === 'day' ? t`Changer de jour` : (meal && formatSlot(i18n, meal.date, meal.meal))}
      topInset={topInset}
      visible={visible}
    >
      {meal !== undefined && renderStep(meal)}
    </BottomSheet>
  )
}

/** The recipe, then opening it, changing its day, its servings and removing it. */
const MealActions = ({ meal, onChange, onChangeDay, onOpenRecipe, onRemove }: MealActionsProps) => {
  const { theme } = useUnistyles()
  const { i18n, t } = useLingui()

  return (
    <View style={styles.actions}>
      <RecipeRow {...meal.recipe} />
      <View>
        {
          (onOpenRecipe !== undefined && meal.archived !== true) && (
            <ListItem
              leadingIcon="chefHat"
              onPress={
                () => {
                  onOpenRecipe(meal.recipe.id)
                }
              }
              trailingIcon="chevronRight"
              showDivider
            >
              {t`Ouvrir la recette`}
            </ListItem>
          )
        }
        <ListItem
          leadingIcon="calendar"
          onPress={onChangeDay}
          trailingIcon="chevronRight"
          value={formatShortSlot(i18n, meal.date, meal.meal)}
          showDivider
        >
          {t`Changer de jour`}
        </ListItem>
        <View style={styles.servings}>
          <Icon color={theme.colors.icon.default} name="users" />
          <View style={styles.servingsLabel}>
            <Text>
              <Trans>
                {'Portions'}
              </Trans>
            </Text>
          </View>
          <Stepper
            min={MIN_SERVINGS}
            onChange={
              (servings) => {
                onChange({ servings })
              }
            }
            value={meal.servings}
          />
        </View>
        <ListItem leadingIcon="trash2" onPress={onRemove} destructive>
          {t`Retirer du planning`}
        </ListItem>
      </View>
    </View>
  )
}

/** The meal and the days of the meal's week; the current slot is checked. */
const MealDayPicker = ({ meal, onChoose }: MealDayPickerProps) => {
  const { i18n, t } = useLingui()
  const [targetMeal, setTargetMeal] = useState<Meal>(meal.meal)
  const days = weekDays(startOfWeek(meal.date))

  return (
    <View style={styles.days}>
      <SegmentedControl
        accessibilityLabel={t`Repas`}
        onChange={setTargetMeal}
        options={
          MEALS.map(({ key }) => {
            return { label: mealLabel(i18n, key), value: key }
          })
        }
        value={targetMeal}
      />
      <View>
        {
          days.map((day, index) => {
            return (
              <ListItem
                key={day.toString()}
                onPress={
                  () => {
                    onChoose({ date: day, meal: targetMeal })
                  }
                }
                showDivider={index < days.length - 1}
                trailingIcon={(targetMeal === meal.meal && day.equals(meal.date)) ? 'check' : undefined}
              >
                {formatLongDate(i18n, day)}
              </ListItem>
            )
          })
        }
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing['2'],
  },
  days: {
    gap: spacing['4'],
  },
  servings: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['3'],
  },
  servingsLabel: {
    flex: 1,
  },
})
