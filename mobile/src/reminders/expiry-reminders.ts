import { msg, plural } from '@lingui/core/macro'

import { regionalLocale } from '@/i18n'

import type { I18n } from '@lingui/core'

import type { Reminder } from '@/account/settings'
import type { StockItem } from '@/components/stock/stock'

type DatedBatch = StockItem & { expiresOn: Temporal.PlainDate; }

type ExpiryReminder = {
  at: Temporal.PlainDateTime;

  /** Once each, by date then by name. */
  ingredients: ReminderIngredient[];
}

type ReminderIngredient = Pick<StockItem, 'ingredientId' | 'name'>

// The days ahead the reminders are scheduled for, again each time the app opens.
const HORIZON_DAYS = 30

// Beyond, the summary names one less and counts the others.
const NAMED_INGREDIENTS = 3

/**
 * Each day's summary, at `hour`, of the batches whose date falls within `daysBefore` days; none on a day without any.
 * Starts today while `hour` is still to come.
 */
const expiryReminders = (items: StockItem[], { daysBefore, hour }: Pick<Reminder, 'daysBefore' | 'hour'>, now: Temporal.PlainDateTime): ExpiryReminder[] => {
  const today = now.toPlainDate()
  const firstDay = now.hour < hour ? today : today.add({ days: 1 })
  const batches = items
    .filter((item): item is DatedBatch => {
      return !item.isBasic && item.expiresOn !== undefined
    })
    // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; `filter` made the copy.
    .sort((first, second) => {
      return Temporal.PlainDate.compare(first.expiresOn, second.expiresOn) || first.name.localeCompare(second.name)
    })

  return Array.from({ length: HORIZON_DAYS }, (_, index) => {
    const day = firstDay.add({ days: index })
    const ingredients = onceEach(batches.filter(({ expiresOn }) => {
      return Temporal.PlainDate.compare(expiresOn, day) >= 0 && day.until(expiresOn).days <= daysBefore
    }))

    return { at: day.toPlainDateTime({ hour }), ingredients }
  }).filter(({ ingredients }) => {
    return ingredients.length > 0
  })
}

/** @returns e.g. « Crème fraîche, courgettes et beurre », « Crème fraîche, courgettes et 2 autres » */
const formatReminderIngredients = (i18n: I18n, ingredients: ReminderIngredient[]) => {
  const names = ingredients.map(({ name }, index) => {
    return index === 0 ? name : name.toLocaleLowerCase(i18n.locale)
  })
  const others = names.length - (NAMED_INGREDIENTS - 1)
  const shown = names.length > NAMED_INGREDIENTS
    ? [...names.slice(0, NAMED_INGREDIENTS - 1), i18n._(msg`${plural(others, { one: '# autre', other: '# autres' })}`)]
    : names

  const list = new Intl.ListFormat(regionalLocale(i18n.locale), { type: 'conjunction' })

  return list.format(shown)
}

// The ingredients of the batches, in their order, at their first batch.
const onceEach = (batches: DatedBatch[]): ReminderIngredient[] => {
  return batches.filter(({ ingredientId }, index) => {
    return batches.findIndex((batch) => {
      return batch.ingredientId === ingredientId
    }) === index
  }).map(({ ingredientId, name }) => {
    return { ingredientId, name }
  })
}

export { expiryReminders, formatReminderIngredients }
export type { ExpiryReminder, ReminderIngredient }
