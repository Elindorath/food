import { toUnitOption } from './to-unit-option'

import type { UnitSystem } from '@/account/settings'

import type { Unit } from './gen/types/Unit'

/** The units of `GET /units`. */
const apiUnits: Unit[] = [
  { abbreviation: 'cl', code: 'cl', dimension: 'VOLUME', label: 'centilitre', system: 'METRIC', toBase: 10 },
  { abbreviation: 'cup', code: 'cup', dimension: 'VOLUME', label: 'tasse américaine', system: 'US', toBase: 236.5882365 },
  { abbreviation: 'fl oz', code: 'fl-oz', dimension: 'VOLUME', label: 'once liquide', system: 'US', toBase: 29.5735295625 },
  { abbreviation: 'g', code: 'g', dimension: 'MASS', label: 'gramme', system: 'METRIC', toBase: 1 },
  { abbreviation: 'kg', code: 'kg', dimension: 'MASS', label: 'kilogramme', system: 'METRIC', toBase: 1_000 },
  { abbreviation: 'l', code: 'l', dimension: 'VOLUME', label: 'litre', system: 'METRIC', toBase: 1_000 },
  { abbreviation: 'lb', code: 'lb', dimension: 'MASS', label: 'livre', system: 'US', toBase: 453.59237 },
  { abbreviation: 'ml', code: 'ml', dimension: 'VOLUME', label: 'millilitre', system: 'METRIC', toBase: 1 },
  { abbreviation: 'oz', code: 'oz', dimension: 'MASS', label: 'once', system: 'US', toBase: 28.349523125 },
  { abbreviation: '', code: 'piece', dimension: 'COUNT', label: 'pièce', system: null, toBase: null },
  { abbreviation: 'c. à s.', code: 'tbsp', dimension: 'VOLUME', label: 'cuillère à soupe', system: null, toBase: 15 },
  { abbreviation: 'c. à c.', code: 'tsp', dimension: 'VOLUME', label: 'cuillère à café', system: null, toBase: 5 },
]

/** The units as the screens get them once `unitSystem` is chosen. */
const unitsIn = (unitSystem: UnitSystem) => {
  return apiUnits.map((unit) => {
    return toUnitOption(unit, unitSystem)
  })
}

export { apiUnits, unitsIn }
