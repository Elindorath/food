import { formatUnit, offeredUnits } from '@/components/recipe/recipe-form'

import type { UnitOption } from '@/components/recipe/recipe-form'

/** Values an ingredient is created from: a name, at least one measure and a default unit. */
type CompleteIngredientValues = NewIngredientValues & { measures: [Measure, ...Measure[]]; unitCode: string; }

/** How an ingredient is measured: it takes every unit of these dimensions. */
type Measure = 'COUNT' | 'MASS' | 'VOLUME'

type MeasuredUnit = UnitOption & { dimension: Measure; }

type NewIngredientValues = {
  aisleCode: string;
  measures: Measure[];
  name: string;
  unitCode?: string;
}

/** In the order of the sheet. */
const MEASURES: Measure[] = ['MASS', 'VOLUME', 'COUNT']

/** « Épicerie », for an ingredient whose aisle is not chosen. */
const DEFAULT_AISLE_CODE = 'grocery'

const initialValues = (name: string): NewIngredientValues => {
  return { name: name.trim(), aisleCode: DEFAULT_AISLE_CODE, measures: [] }
}

const isComplete = (values: NewIngredientValues): values is CompleteIngredientValues => {
  return values.name.trim() !== '' && values.measures.length > 0 && values.unitCode !== undefined
}

/** @returns the units offered, e.g. « g, kg » */
const measureCaption = (units: MeasuredUnit[], measure: Measure) => {
  return offeredUnits(unitsOf(units, [measure])).map((unit) => {
    return formatUnit(unit)
  }).join(', ')
}

/** Checks or unchecks a measure; the default unit is cleared once none of the measures has it. */
const toggleMeasure = (values: NewIngredientValues, units: MeasuredUnit[], measure: Measure): NewIngredientValues => {
  const isChecked = !values.measures.includes(measure)
  const measures = MEASURES.filter((listed) => {
    return listed === measure ? isChecked : values.measures.includes(listed)
  })
  const isUnitKept = unitsOf(units, measures).some(({ code }) => {
    return code === values.unitCode
  })

  return { ...values, measures, unitCode: isUnitKept ? values.unitCode : undefined }
}

/** The units of the measures, in the order of `units`. */
const unitsOf = (units: MeasuredUnit[], measures: Measure[]) => {
  return units.filter(({ dimension }) => {
    return measures.includes(dimension)
  })
}

export type { CompleteIngredientValues, Measure, MeasuredUnit, NewIngredientValues }
export { initialValues, isComplete, measureCaption, MEASURES, toggleMeasure, unitsOf }
