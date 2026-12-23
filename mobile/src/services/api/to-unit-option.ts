import type { UnitSystem } from '@/account/settings'
import type { UnitOption } from '@/components/recipe/recipe-form'

import type { Unit } from './gen/types/Unit'

/** The scale of the quantities of a unit, when it belongs to the system not chosen. */
const scaleOf = ({ dimension, system }: Unit, unitSystem: UnitSystem) => {
  if (unitSystem === 'imperial' && system === 'METRIC') {
    return dimension === 'MASS' ? 'usMass' : 'usVolume'
  }

  if (unitSystem === 'metric' && system === 'US') {
    return dimension === 'MASS' ? 'metricMass' : 'metricVolume'
  }

  return undefined
}

/** A unit of `GET /units`, as the screens name it and convert its quantities to `unitSystem`. */
const toUnitOption = (unit: Unit, unitSystem: UnitSystem): UnitOption => {
  const { abbreviation, code, label, toBase } = unit

  return { name: label, abbreviation, code, scale: scaleOf(unit, unitSystem), toBase: toBase ?? undefined }
}

export { toUnitOption }
