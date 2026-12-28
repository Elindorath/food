import { msg } from '@lingui/core/macro'

import { deviceLocale, regionalLocale } from '@/i18n'
import { formatLongDate, formatShortWeekday, formatWeekday } from '@/utils/formatters'

import type { I18n, MessageDescriptor } from '@lingui/core'

import type { RecipeSummary } from '@/components/recipe/recipe'

/** What filling the slots without a main course did. */
type FilledSlots = {

  /** The meals it planned. */
  mealIds: string[];

  /** Slots left as they were, for want of another recipe. */
  unfilledCount: number;
}

type Meal = 'dinner' | 'lunch'

const DAYS_PER_WEEK = 7

/** The dish type « Plat » of `GET /dish-types`. */
const MAIN_DISH_TYPE_CODE = 'MAIN'

const MEALS: Array<{ key: Meal; label: MessageDescriptor; }> = [
  { key: 'lunch', label: msg`Midi` },
  { key: 'dinner', label: msg`Soir` },
]

type PlannedMeal = {
  date: Temporal.PlainDate;
  id: string;
  meal: Meal;
  recipe: RecipeSummary;
  servings: number;

  /** The recipe was deleted: the meal keeps it, and it no longer opens. */
  archived?: boolean;
}

type PlannedMealChange = Partial<Pick<PlannedMeal, 'date' | 'meal' | 'servings'>>

type Slot = { date: Temporal.PlainDate; meal: Meal; }

const capitalize = (text: string) => {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const endOfWeek = (date: Temporal.PlainDate) => {
  return startOfWeek(date).add({ days: DAYS_PER_WEEK - 1 })
}

/** First day of the week in the device's region, numbered like `Temporal.PlainDate.dayOfWeek` (1 for Monday, 7 for Sunday). */
const firstDayOfWeek = () => {
  const locale = new Intl.Locale(regionalLocale(deviceLocale()))

  return locale.getWeekInfo().firstDay
}

/** @returns e.g. "Mercredi 11" */
const formatDay = (i18n: I18n, date: Temporal.PlainDate) => {
  return capitalize(formatWeekday(i18n, date))
}

/** @returns e.g. "lundi et mardi", "lundi, mardi et mercredi" */
const formatDayNames = (i18n: I18n, days: Temporal.PlainDate[]) => {
  const weekday = new Intl.DateTimeFormat(regionalLocale(i18n.locale), { weekday: 'long' })

  const list = new Intl.ListFormat(regionalLocale(i18n.locale), { type: 'conjunction' })

  return list.format(days.map((day) => {
    return weekday.format(day)
  }))
}

/** @returns e.g. « Prévue vendredi 13 novembre, soir » */
const formatPlannedOn = (i18n: I18n, { date, meal }: Slot) => {
  const day = formatLongDate(i18n, date)
  const slot = mealLabel(i18n, meal).toLocaleLowerCase(i18n.locale)

  return i18n._(msg`Prévue ${day}, ${slot}`)
}

/** @returns e.g. "ven. 13 · Soir" */
const formatShortSlot = (i18n: I18n, date: Temporal.PlainDate, meal: Meal) => {
  return `${formatShortWeekday(i18n, date)} · ${mealLabel(i18n, meal)}`
}

/** @returns e.g. "Jeudi 12 · Soir" */
const formatSlot = (i18n: I18n, date: Temporal.PlainDate, meal: Meal) => {
  return `${formatDay(i18n, date)} · ${mealLabel(i18n, meal)}`
}

/** @returns e.g. "9 – 15 novembre", or "30 novembre – 6 décembre" across two months */
const formatWeekRange = (i18n: I18n, weekStart: Temporal.PlainDate) => {
  const lastDay = endOfWeek(weekStart)
  const dayMonth = new Intl.DateTimeFormat(regionalLocale(i18n.locale), { day: 'numeric', month: 'long' })

  if (weekStart.month !== lastDay.month) {
    return `${dayMonth.format(weekStart)} – ${dayMonth.format(lastDay)}`
  }

  // Hermes has no `formatRange`: the start day goes before the end day, wherever the locale puts the day.
  const day = new Intl.DateTimeFormat(regionalLocale(i18n.locale), { day: 'numeric' })
  const startDay = day.format(weekStart)

  return dayMonth.formatToParts(lastDay)
    .map(({ type, value }) => {
      return type === 'day' ? `${startDay} – ${value}` : value
    })
    .join('')
}

const mealLabel = (i18n: I18n, meal: Meal) => {
  const label = MEALS.find(({ key }) => {
    return key === meal
  })?.label

  return label === undefined ? '' : i18n._(label)
}

/** The meals of a slot, in their order in `meals`. */
const mealsAt = (meals: PlannedMeal[], date: Temporal.PlainDate, meal: Meal) => {
  return meals.filter((planned) => {
    return planned.meal === meal && planned.date.equals(date)
  })
}

/** The slots of the week from `today` on that have no main course, in their order; a slot with only a dessert is one. */
const slotsWithoutMain = (meals: PlannedMeal[], weekStart: Temporal.PlainDate, today: Temporal.PlainDate): Slot[] => {
  return weekDays(weekStart)
    .filter((day) => {
      return Temporal.PlainDate.compare(day, today) >= 0
    })
    .flatMap((date) => {
      return MEALS.map(({ key }) => {
        return { date, meal: key }
      })
    })
    .filter(({ date, meal }) => {
      return mealsAt(meals, date, meal).every(({ recipe }) => {
        return recipe.dishTypeCode !== MAIN_DISH_TYPE_CODE
      })
    })
}

/** First day of the week holding the date, e.g. Monday in France, Sunday in the United States. */
const startOfWeek = (date: Temporal.PlainDate) => {
  return date.subtract({ days: (date.dayOfWeek - firstDayOfWeek() + DAYS_PER_WEEK) % DAYS_PER_WEEK })
}

/** A planned meal, as a slot shows it. */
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

const weekDays = (weekStart: Temporal.PlainDate) => {
  return Array.from({ length: DAYS_PER_WEEK }, (_, index) => {
    return weekStart.add({ days: index })
  })
}

export {
  DAYS_PER_WEEK,
  endOfWeek,
  formatDay,
  formatDayNames,
  formatPlannedOn,
  formatShortSlot,
  formatSlot,
  formatWeekRange,
  MAIN_DISH_TYPE_CODE,
  mealLabel,
  MEALS,
  mealsAt,
  slotsWithoutMain,
  startOfWeek,
  toSlotRecipe,
  weekDays,
}
export type { FilledSlots, Meal, PlannedMeal, PlannedMealChange, Slot }
