import type BigNumber from 'bignumber.js'

type ConversionTables = {
  // Grams per unit of an ingredient, keyed by `${ingredientId}:${unitCode}`.
  gramsPerUnit: Map<string, BigNumber>;
  units: Map<string, Unit>;
}

// `undefined` when the units measure different things and the ingredient gives no weight for one of them.
type Converter = (quantity: BigNumber, from: string, to: string) => BigNumber | undefined

type Unit = { dimension: 'COUNT' | 'MASS' | 'VOLUME'; toBase: BigNumber | null; }

const converterFor = (tables: ConversionTables, ingredientId: string): Converter => {
  const gramsOf = (unitCode: string) => {
    const unit = tables.units.get(unitCode)

    return tables.gramsPerUnit.get(`${ingredientId}:${unitCode}`) ?? (unit?.dimension === 'MASS' ? unit.toBase : null)
  }

  return (quantity, from, to) => {
    const source = tables.units.get(from)
    const target = tables.units.get(to)
    const sourceGrams = gramsOf(from)
    const targetGrams = gramsOf(to)

    if (from === to) {
      return quantity
    }

    if (source?.dimension === target?.dimension && source?.toBase && target?.toBase) {
      return quantity.times(source.toBase).div(target.toBase)
    }

    return (sourceGrams && targetGrams) ? quantity.times(sourceGrams).div(targetGrams) : undefined
  }
}

// The tables from the rows of `unit` and `ingredient_unit`.
const toConversionTables = (
  units: Array<Unit & { code: string; }>,
  gramsPerUnit: Array<{ gramsPerUnit: BigNumber | null; ingredientId: string; unitCode: string; }>,
): ConversionTables => {
  return {
    gramsPerUnit: new Map(gramsPerUnit.flatMap(({ ingredientId, gramsPerUnit: grams, unitCode }) => {
      return grams === null ? [] : [[`${ingredientId}:${unitCode}`, grams] as const]
    })),
    units: new Map(units.map(({ code, ...unit }) => {
      return [code, unit]
    })),
  }
}

export { converterFor, toConversionTables }
export type { ConversionTables, Converter, Unit }
