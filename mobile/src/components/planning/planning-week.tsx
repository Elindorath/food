import { Badge, Button, EmptyState, spacing, Text } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { MealSlot } from './meal-slot'
import { formatDay, formatDayNames, MEALS, mealsAt, startOfWeek, weekDays } from './planning'
import { PlanningSkeleton } from './planning-skeleton'

import type { PlannedMeal, Slot } from './planning'

export type PlanningWeekProps = {
  readonly isLoading: boolean;

  /** Planned meals of any week: those of the shown week are shown. */
  readonly meals: PlannedMeal[];
  readonly onOpenMeal: (meal: PlannedMeal) => void;
  readonly onOpenSlot: (slot: Slot) => void;
  readonly today: Temporal.PlainDate;
  readonly weekStart: Temporal.PlainDate;

  /** Offered when the week is empty and is not the current one. */
  readonly onShowCurrentWeek?: () => void;
}

type PlanningDayProps = {
  readonly date: Temporal.PlainDate;
  readonly isToday: boolean;
  readonly meals: PlannedMeal[];
  readonly onOpenMeal: (meal: PlannedMeal) => void;
  readonly onOpenSlot: (slot: Slot) => void;
}

/** The days of a week with their meals; past days of the current week start hidden. */
export const PlanningWeek = ({ isLoading, meals, onOpenMeal, onOpenSlot, onShowCurrentWeek, today, weekStart }: PlanningWeekProps) => {
  const { i18n, t } = useLingui()
  const [showsPastDays, setShowsPastDays] = useState(false)

  if (isLoading) {
    return <PlanningSkeleton />
  }

  const days = weekDays(weekStart)
  const pastDays = (!showsPastDays && weekStart.equals(startOfWeek(today)))
    ? days.filter((day) => {
        return Temporal.PlainDate.compare(day, today) < 0
      })
    : []
  const isWeekEmpty = days.every((day) => {
    return MEALS.every(({ key }) => {
      return mealsAt(meals, day, key).length === 0
    })
  })

  return (
    <>
      {
        isWeekEmpty && (
          <EmptyState
            action={onShowCurrentWeek && { label: t`Revenir à cette semaine`, onPress: onShowCurrentWeek }}
            icon="calendar"
            message={t`Touchez un créneau pour y ajouter une recette, ou planifiez-la depuis sa fiche.`}
            size="inline"
            title={t`Rien de prévu cette semaine`}
          />
        )
      }
      {
        pastDays.length > 0 && (
          <View style={styles.pastDays}>
            <Button
              onPress={
                () => {
                  setShowsPastDays(true)
                }
              }
              size="small"
              variant="ghost"
            >
              {t`Afficher ${ph({ days: formatDayNames(i18n, pastDays) })}`}
            </Button>
          </View>
        )
      }
      {
        days.filter((day) => {
          return !pastDays.includes(day)
        }).map((day) => {
          return (
            <PlanningDay
              date={day}
              isToday={day.equals(today)}
              key={day.toString()}
              meals={meals}
              onOpenMeal={onOpenMeal}
              onOpenSlot={onOpenSlot}
            />
          )
        })
      }
    </>
  )
}

/** A day with its lunch and dinner slots. */
const PlanningDay = ({ date, isToday, meals, onOpenMeal, onOpenSlot }: PlanningDayProps) => {
  const { i18n, t } = useLingui()

  return (
    <View style={styles.day}>
      <View style={styles.dayTitle}>
        <Text accessibilityRole="header" variant="labelStrong">
          {formatDay(i18n, date)}
        </Text>
        {
          isToday && (
            <Badge size="small" variant="primary">
              {t`Aujourd’hui`}
            </Badge>
          )
        }
      </View>
      {
        MEALS.map(({ key }) => {
          return (
            <MealSlot
              key={key}
              meal={key}
              meals={
                mealsAt(meals, date, key).map((planned) => {
                  const open = () => {
                    onOpenMeal(planned)
                  }

                  return { id: planned.id, onActions: open, onPress: open, recipe: toSlotRecipe(planned) }
                })
              }
              onAdd={
                () => {
                  onOpenSlot({ date, meal: key })
                }
              }
            />
          )
        })
      }
    </View>
  )
}

const toSlotRecipe = ({ archived, recipe, servings }: PlannedMeal) => {
  const hasTime = recipe.preparationTime !== undefined || recipe.cookingTime !== undefined

  return {
    archived,
    imageUrl: recipe.imageUrl,
    servings,
    title: recipe.title,
    totalTime: hasTime ? (recipe.preparationTime ?? 0) + (recipe.cookingTime ?? 0) : undefined,
  }
}

const styles = StyleSheet.create({
  day: {
    gap: spacing['2'],
  },
  dayTitle: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['2'],
  },
  pastDays: {
    alignItems: 'flex-start',
  },
})
