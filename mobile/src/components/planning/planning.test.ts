import { i18n } from '@lingui/core'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { endOfWeek, formatDayNames, formatShortSlot, formatSlot, formatWeekRange, mealsAt, slotsWithoutMain, startOfWeek, weekDays } from './planning'

import type { PlannedMeal } from './planning'

const region = vi.hoisted(() => {
  return { locale: 'fr-FR' }
})

vi.mock(import('@/i18n'), async (importOriginal) => {
  return { ...(await importOriginal()), regionalLocale: () => {
    return region.locale
  } }
})

describe('planning', () => {
  it('should start the week on Monday in France', () => {
    expect(startOfWeek(Temporal.PlainDate.from('2026-11-11'))).toStrictEqual(Temporal.PlainDate.from('2026-11-09'))
    expect(startOfWeek(Temporal.PlainDate.from('2026-11-15'))).toStrictEqual(Temporal.PlainDate.from('2026-11-09'))
    expect(weekDays(Temporal.PlainDate.from('2026-11-09')).at(-1)).toStrictEqual(Temporal.PlainDate.from('2026-11-15'))
    expect(endOfWeek(Temporal.PlainDate.from('2026-11-11'))).toStrictEqual(Temporal.PlainDate.from('2026-11-15'))
  })

  it('should start the week on Sunday in the United States', () => {
    region.locale = 'en-US'
    onTestFinished(() => {
      region.locale = 'fr-FR'
    })

    expect(startOfWeek(Temporal.PlainDate.from('2026-11-11'))).toStrictEqual(Temporal.PlainDate.from('2026-11-08'))
    expect(endOfWeek(Temporal.PlainDate.from('2026-11-11'))).toStrictEqual(Temporal.PlainDate.from('2026-11-14'))
  })

  it('should name the month once unless the week spans two', () => {
    expect(formatWeekRange(i18n, Temporal.PlainDate.from('2026-11-09'))).toBe('9 – 15 novembre')
    expect(formatWeekRange(i18n, Temporal.PlainDate.from('2026-11-30'))).toBe('30 novembre – 6 décembre')
  })

  it('should format the slots and the hidden days', () => {
    expect(formatSlot(i18n, Temporal.PlainDate.from('2026-11-12'), 'dinner')).toBe('Jeudi 12 · Soir')
    expect(formatShortSlot(i18n, Temporal.PlainDate.from('2026-11-13'), 'lunch')).toBe('ven. 13 · Midi')
    expect(formatDayNames(i18n, [Temporal.PlainDate.from('2026-11-09')])).toBe('lundi')
    expect(formatDayNames(i18n, [Temporal.PlainDate.from('2026-11-09'), Temporal.PlainDate.from('2026-11-10')])).toBe('lundi et mardi')
    expect(formatDayNames(i18n, weekDays(Temporal.PlainDate.from('2026-11-09')).slice(0, 3))).toBe('lundi, mardi et mercredi')
  })

  it('should find the meals of a slot in their order', () => {
    const date = Temporal.PlainDate.from('2026-11-12')
    const soup: PlannedMeal = { id: 'm1', date, meal: 'dinner', recipe: { id: 'r1', title: 'Velouté' }, servings: 2 }
    const risotto: PlannedMeal = { id: 'm2', date, meal: 'dinner', recipe: { id: 'r2', title: 'Risotto' }, servings: 2 }

    expect(mealsAt([soup, risotto], date, 'dinner')).toStrictEqual([soup, risotto])
    expect(mealsAt([soup, risotto], date, 'lunch')).toStrictEqual([])
  })

  it('should find the slots without a main course from today on', () => {
    const firstDay = Temporal.PlainDate.from('2026-11-14')
    const lastDay = Temporal.PlainDate.from('2026-11-15')
    const curry: PlannedMeal = { id: 'm1', date: firstDay, meal: 'lunch', recipe: { id: 'r1', dishTypeCode: 'MAIN', title: 'Curry' }, servings: 2 }
    const cake: PlannedMeal = { id: 'm2', date: lastDay, meal: 'dinner', recipe: { id: 'r2', dishTypeCode: 'DESSERT', title: 'Gâteau' }, servings: 2 }

    expect(slotsWithoutMain([curry, cake], startOfWeek(firstDay), firstDay)).toStrictEqual([
      { date: firstDay, meal: 'dinner' },
      { date: lastDay, meal: 'lunch' },
      { date: lastDay, meal: 'dinner' },
    ])
    expect(slotsWithoutMain([], startOfWeek(firstDay), lastDay.add({ days: 1 }))).toStrictEqual([])
  })
})
