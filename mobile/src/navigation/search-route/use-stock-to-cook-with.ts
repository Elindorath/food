import { useStock } from '@/services/api/use-stock'
import { useUnits } from '@/services/api/use-units'

/** The stock and the units « Cuisiner avec ce que j'ai » lists; it is offered only with a batch in stock. */
export const useStockToCookWith = () => {
  const stock = useStock()
  const units = useUnits()
  const items = stock.data ?? []

  return {
    hasBatches: items.some(({ isBasic }) => {
      return !isBasic
    }),
    items,
    units: units.data ?? [],
  }
}
