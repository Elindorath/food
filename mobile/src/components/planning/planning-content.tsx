import { Banner, Button } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { formatDateTime } from '@/utils/formatters'

import { slotsWithoutMain, startOfWeek } from './planning'
import { PlanningWeek } from './planning-week'
import { WeekNavigator } from './week-navigator'

import type { PlannedMeal, Slot } from './planning'

export type PlanningContentProps = {
  readonly isLoading: boolean;

  /** Planned meals of any week: those of the shown week are shown. */
  readonly meals: PlannedMeal[];
  readonly onOpenMeal: (meal: PlannedMeal) => void;
  readonly onOpenSlot: (slot: Slot) => void;

  /** Day the week opens on; earlier days of this week start hidden. */
  readonly today: Temporal.PlainDate;

  /** The slots of onFillSlots are being filled. */
  readonly isFilling?: boolean;

  /** Date of the shown planning while offline. */
  readonly offlineSince?: Temporal.Instant;

  /** Called with the first day of the shown week, to load it. */
  readonly onChangeWeek?: (weekStart: Temporal.PlainDate) => void;

  /** Called with the slots of the shown week without a main course, from `today` on, to plan one in each. */
  readonly onFillSlots?: (slots: Slot[]) => void;

  /** First day of the shown week, when the parent decides it; the week of `today` by default. */
  readonly weekStart?: Temporal.PlainDate;
}

/** The offline banner, the week navigation and the shown week. */
export const PlanningContent = ({
  isFilling = false,
  isLoading,
  meals,
  offlineSince,
  onChangeWeek,
  onFillSlots,
  onOpenMeal,
  onOpenSlot,
  today,
  weekStart: decidedWeekStart,
}: PlanningContentProps) => {
  const { i18n, t } = useLingui()
  const currentWeek = startOfWeek(today)
  const [ownWeekStart, setOwnWeekStart] = useState(currentWeek)
  const weekStart = decidedWeekStart ?? ownWeekStart
  const slotsToFill = isLoading ? [] : slotsWithoutMain(meals, weekStart, today)

  const showWeek = (start: Temporal.PlainDate) => {
    setOwnWeekStart(start)
    onChangeWeek?.(start)
  }

  return (
    <>
      {
        offlineSince !== undefined && (
          <Banner
            message={t`Le planning se consulte sans réseau. Les modifications reprendront au retour du réseau.`}
            title={t`Hors ligne · planning du ${ph({ date: formatDateTime(i18n, offlineSince) })}`}
            variant="warning"
          />
        )
      }
      <WeekNavigator onChange={showWeek} weekStart={weekStart} />
      {
        onFillSlots !== undefined && slotsToFill.length > 0 && (
          <Button
            accessibilityLabel={t`Remplir avec des plats`}
            loading={isFilling}
            onPress={
              () => {
                onFillSlots(slotsToFill)
              }
            }
            size="small"
            variant="secondary"
          >
            {t`Remplir avec des plats`}
          </Button>
        )
      }
      <PlanningWeek
        isLoading={isLoading}
        key={weekStart.toString()}
        meals={meals}
        onOpenMeal={onOpenMeal}
        onOpenSlot={onOpenSlot}
        onShowCurrentWeek={
          weekStart.equals(currentWeek)
            ? undefined
            : () => {
                showWeek(currentWeek)
              }
        }
        today={today}
        weekStart={weekStart}
      />
    </>
  )
}
