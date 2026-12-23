import { BottomSheet, DayCell, SegmentedControl, spacing, Stepper, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { formatLongDate, formatWeekdayAbbreviation } from '@/utils/formatters'

import { mealLabel, MEALS, startOfWeek, weekDays } from './planning'
import { WeekNavigator } from './week-navigator'

import type { Meal, Slot } from './planning'

export type AddToPlanningSheetProps = {
  readonly onAdd: (slot: Slot, servings: number) => void;
  readonly onDismiss: () => void;

  /** Servings the sheet opens with. */
  readonly servings: number;
  readonly today: Temporal.PlainDate;
  readonly visible: boolean;
  readonly bottomInset?: number;

  /** A meal already planned: the sheet opens on it to move it, as « Replanifier ». */
  readonly planned?: Slot;
  readonly topInset?: number;
}

type Choice = Slot & {
  servings: number;

  /** First day of the week the sheet shows. */
  weekStart: Temporal.PlainDate;
}

const MAX_SERVINGS = 100
const MIN_SERVINGS = 1

/** The day, the meal and the servings of a recipe to plan; each opening starts over on today's dinner, or on the planned meal. */
export const AddToPlanningSheet = ({ bottomInset, onAdd, onDismiss, planned, servings, today, topInset, visible }: AddToPlanningSheetProps) => {
  const { i18n, t } = useLingui()
  const [choice, setChoice] = useState(() => {
    return initialChoice(planned ?? { date: today, meal: 'dinner' }, servings)
  })
  const [wasVisible, setWasVisible] = useState(visible)

  if (visible !== wasVisible) {
    setWasVisible(visible)

    if (visible) {
      setChoice(initialChoice(planned ?? { date: today, meal: 'dinner' }, servings))
    }
  }

  const choose = (change: Partial<Choice>) => {
    setChoice({ ...choice, ...change })
  }

  return (
    <BottomSheet
      actions={
        [
          { label: t`Annuler`, onPress: onDismiss },
          {
            label: planned === undefined ? t`Ajouter` : t`Enregistrer`,
            onPress: () => {
              onDismiss()
              onAdd({ date: choice.date, meal: choice.meal }, choice.servings)
            },
          },
        ]
      }
      bottomInset={bottomInset}
      onDismiss={onDismiss}
      title={planned === undefined ? t`Ajouter au planning` : t`Replanifier`}
      topInset={topInset}
      visible={visible}
    >
      <View style={styles.form}>
        <View>
          <WeekNavigator
            onChange={
              (weekStart) => {
                choose({ weekStart })
              }
            }
            weekStart={choice.weekStart}
          />
          <View style={styles.days}>
            {
              weekDays(choice.weekStart).map((day) => {
                return (
                  <View key={day.toString()} style={styles.day}>
                    <DayCell
                      accessibilityLabel={formatLongDate(i18n, day)}
                      day={day.day}
                      onPress={
                        () => {
                          choose({ date: day })
                        }
                      }
                      selected={day.equals(choice.date)}
                      weekday={formatWeekdayAbbreviation(i18n, day)}
                    />
                  </View>
                )
              })
            }
          </View>
        </View>
        <View style={styles.field}>
          <Text variant="label">
            {t`Repas`}
          </Text>
          <SegmentedControl<Meal>
            accessibilityLabel={t`Repas`}
            onChange={
              (meal) => {
                choose({ meal })
              }
            }
            options={
              MEALS.map(({ key }) => {
                return { label: mealLabel(i18n, key), value: key }
              })
            }
            value={choice.meal}
          />
        </View>
        <View style={styles.servings}>
          <Stepper
            label={t`Portions`}
            max={MAX_SERVINGS}
            min={MIN_SERVINGS}
            onChange={
              (value) => {
                choose({ servings: value })
              }
            }
            value={choice.servings}
          />
        </View>
      </View>
    </BottomSheet>
  )
}

const initialChoice = ({ date, meal }: Slot, servings: number): Choice => {
  return { date, meal, servings, weekStart: startOfWeek(date) }
}

const styles = StyleSheet.create({
  day: {
    flex: 1,
  },
  days: {
    flexDirection: 'row',
    gap: spacing['2'],
  },
  field: {
    gap: spacing['2'],
  },
  form: {
    gap: spacing['4'],
  },
  servings: {
    alignItems: 'flex-start',
  },
})
