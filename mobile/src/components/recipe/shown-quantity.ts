import { formatQuantityInput } from '@/utils/formatters'

import { formatUnit, parseQuantity } from './recipe-form'
import { formatScaledQuantity, stepOf } from './scaled-quantity'

import type { I18n } from '@lingui/core'

import type { UnitOption, UnitScale } from './recipe-form'

/** A quantity and its unit. */
type Count = { quantity: number; unitCode: string; }

type Rounding = 'nearest' | 'up'

/** A unit of a scale, for quantities below `below` grams or millilitres. */
type ScaleUnit = { below: number; code: string; }

type Shown = {
  units: UnitOption[];

  /** Of a converted quantity; the others show as they are. */
  rounding?: Rounding;
}

/** The units a quantity converts to, smallest first. */
const SCALES: { [Key in UnitScale]: ScaleUnit[] } = {
  metricMass: [{ below: 1_000, code: 'g' }, { below: Number.POSITIVE_INFINITY, code: 'kg' }],
  metricVolume: [{ below: 1_000, code: 'ml' }, { below: Number.POSITIVE_INFINITY, code: 'l' }],
  // 2 lb, or 32 oz.
  usMass: [{ below: 907.185, code: 'oz' }, { below: Number.POSITIVE_INFINITY, code: 'lb' }],
  // 1 tbsp, then 4 tbsp.
  usVolume: [{ below: 15, code: 'tsp' }, { below: 60, code: 'tbsp' }, { below: Number.POSITIVE_INFINITY, code: 'fl-oz' }],
}

/** The unit proposed instead of one of the other system. */
const EQUIVALENTS = new Map([
  ['cl', 'fl-oz'],
  ['cup', 'ml'],
  ['fl-oz', 'ml'],
  ['g', 'oz'],
  ['kg', 'lb'],
  ['l', 'fl-oz'],
  ['lb', 'kg'],
  ['ml', 'fl-oz'],
  ['oz', 'g'],
])

/** Rounding step of kilograms and litres converted from US units. */
const LARGE_METRIC_STEP = 0.05

/** What rounding up ignores: the API rounds to the hundredth, and 1 lb read as 453.6 g must stay 16 oz. */
const ROUNDING_TOLERANCE = 0.001

const HUNDREDTHS = 100

/** `count` in the chosen system, rounded as a cook measures it; undefined when its unit is not of the other system. */
const convertCount = ({ quantity, unitCode }: Count, units: UnitOption[], rounding: Rounding = 'nearest'): Count | undefined => {
  const unit = findUnit(units, unitCode)

  if (unit?.scale === undefined || unit.toBase === undefined) {
    return undefined
  }

  const base = quantity * unit.toBase
  const target = findUnit(units, SCALES[unit.scale].find(({ below }) => {
    return base < below
  })?.code)

  return target?.toBase === undefined ? undefined : { quantity: roundTo(base / target.toBase, target.code, rounding), unitCode: target.code }
}

const findUnit = (units: UnitOption[], unitCode: string | undefined) => {
  return units.find(({ code }) => {
    return code === unitCode
  })
}

/** @returns e.g. « 125 g », « 3 ½ oz », « 6 » for a unit without abbreviation */
const formatAmount = (i18n: I18n, count: Count, shown: Shown) => {
  const { quantity, unit } = toShownAmount(i18n, count, shown)

  return [quantity, unit?.abbreviation].filter(Boolean).join(' ')
}

/** The unit to start from for an ingredient usually counted in `unitCode`: of the chosen system, and among `unitCodes`. */
const proposedUnitCode = (unitCode: string, units: UnitOption[], unitCodes?: string[]) => {
  const equivalent = EQUIVALENTS.get(unitCode)
  const isProposed = findUnit(units, unitCode)?.scale !== undefined
    && equivalent !== undefined
    && findUnit(units, equivalent) !== undefined
    && unitCodes?.includes(equivalent) !== false

  return isProposed ? equivalent : unitCode
}

/** `quantity` rounded to the step of its unit, never to 0. */
const roundTo = (quantity: number, unitCode: string, rounding: Rounding) => {
  const step = stepOf(quantity, unitCode) ?? LARGE_METRIC_STEP
  const steps = quantity / step
  const rounded = rounding === 'up' ? Math.ceil(steps * (1 - ROUNDING_TOLERANCE)) : Math.round(steps)

  return Math.round(Math.max(rounded, 1) * step * HUNDREDTHS) / HUNDREDTHS
}

/** `count` in the chosen system: its quantity in the locale, and its unit. */
const toShownAmount = (i18n: I18n, count: Count, { rounding, units }: Shown) => {
  const { quantity, unitCode } = convertCount(count, units, rounding) ?? count

  return { quantity: formatScaledQuantity(i18n, quantity, unitCode), unit: findUnit(units, unitCode) }
}

/** A batch as its fields show it: its quantity, text in the locale, in the chosen system. */
const toShownBatch = <Batch extends { quantity?: string; unitCode?: string; }>(i18n: I18n, batch: Batch, units: UnitOption[]): Batch => {
  const quantity = parseQuantity(batch.quantity ?? '')

  if (quantity === undefined || batch.unitCode === undefined) {
    return batch
  }

  const count = { quantity, unitCode: batch.unitCode }
  const shown = convertCount(count, units) ?? count

  return { ...batch, quantity: formatQuantityInput(i18n, shown.quantity), unitCode: shown.unitCode }
}

/** @returns the unit's name in a list or a field, or its code once retired */
const unitLabel = (units: UnitOption[], unitCode: string) => {
  return formatUnit(findUnit(units, unitCode)) ?? unitCode
}

export { convertCount, formatAmount, proposedUnitCode, toShownAmount, toShownBatch, unitLabel }
