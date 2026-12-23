import { formatQuantity } from '@/utils/formatters'

import type { I18n } from '@lingui/core'

// Rounding step of a scaled quantity, by unit; other units keep two decimals.
// eslint-disable-next-line @typescript-eslint/no-magic-numbers -- The steps a cook measures with
const STEPS = new Map([['g', 5], ['ml', 5], ['piece', 0.5], ['tbsp', 0.25], ['tsp', 0.25]])

// Below this, grams and millilitres round to the unit: 5 g of yeast must not become 0 or 10.
const SMALL_METRIC = 10
const METRIC = new Set(['g', 'ml'])

// Vague quantities stay as written.
const UNSCALED = new Set(['pinch'])

// eslint-disable-next-line @typescript-eslint/no-magic-numbers -- The fractions a glyph shows
const FRACTIONS = new Map([[0.25, '¼'], [0.5, '½'], [0.75, '¾']])

/** @returns e.g. « 1 ½ » for pieces and spoons, « 250 » otherwise */
const formatScaledQuantity = (i18n: I18n, quantity: number, unitCode: string) => {
  const whole = Math.floor(quantity)
  const fraction = (STEPS.get(unitCode) ?? 1) < 1 ? FRACTIONS.get(quantity - whole) : undefined

  if (fraction === undefined) {
    return formatQuantity(i18n, quantity)
  }

  return whole === 0 ? fraction : `${formatQuantity(i18n, whole)} ${fraction}`
}

/** `quantity` rounded up to the step a cook measures with: what is missing is never shown below what is lacking. */
const roundUpQuantity = (quantity: number, unitCode: string) => {
  const step = stepOf(quantity, unitCode)

  return step === undefined ? quantity : Math.ceil(quantity / step) * step
}

/** `quantity` of a recipe made for `factor` times its servings, rounded as a cook measures it. */
const scaleQuantity = (quantity: number, factor: number, unitCode: string) => {
  if (factor === 1 || UNSCALED.has(unitCode)) {
    return quantity
  }

  const scaled = quantity * factor
  const step = stepOf(scaled, unitCode)

  return step === undefined ? scaled : Math.max(Math.round(scaled / step) * step, step)
}

/** The rounding step of `quantity`, if its unit has one. */
const stepOf = (quantity: number, unitCode: string) => {
  return (METRIC.has(unitCode) && quantity < SMALL_METRIC) ? 1 : STEPS.get(unitCode)
}

export { formatScaledQuantity, roundUpQuantity, scaleQuantity }
