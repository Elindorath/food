import * as z from 'zod'

import { clientIdSchema } from '../common/zod/client-id-schema.ts'
import { instantSchema, parseInstant } from '../common/zod/instant-schema.ts'
import { createPageSchema } from '../common/zod/pagination-schema.ts'
import { plainDateSchema } from '../common/zod/plain-date-schema.ts'
import { quantitySchema } from '../common/zod/quantity-schema.ts'

type QuantityFields = { quantity?: unknown; unitCode?: unknown; }

// A quantity has a unit, and a batch whose quantity is not known has neither.
const checkQuantityUnit = ({ quantity, unitCode }: QuantityFields, context: z.RefinementCtx) => {
  if ((quantity === undefined) !== (unitCode === undefined)) {
    context.addIssue({ code: 'custom', message: 'Quantity and unit are sent together', path: [quantity === undefined ? 'quantity' : 'unitCode'] })

    return
  }

  if ((quantity === null) !== (unitCode === null)) {
    context.addIssue({ code: 'custom', message: 'Quantity and unit are both null or both set', path: [quantity === null ? 'quantity' : 'unitCode'] })
  }
}

const createStockItemSchema = z.strictObject({
  id: clientIdSchema.optional(),
  ingredientId: z.uuid(),
  bestBefore: plainDateSchema.nullable(),
  locationCode: z.string(),
  quantity: quantitySchema.nullable(),
  unitCode: z.string().nullable(),
}).superRefine(checkQuantityUnit)
  .meta({ id: 'CreateStockItem' })

// `quantity` and `unitCode` move together. `changedAt`, the client time of the change, decides between concurrent changes.
const stockItemPatchSchema = z.strictObject({
  bestBefore: plainDateSchema.nullable().optional(),
  changedAt: instantSchema.transform(parseInstant),
  locationCode: z.string().optional(),
  quantity: quantitySchema.nullable().optional(),
  unitCode: z.string().nullish(),
}).superRefine((patch, context) => {
  checkQuantityUnit(patch, context)

  if (patch.bestBefore === undefined && patch.locationCode === undefined && patch.quantity === undefined && patch.unitCode === undefined) {
    context.addIssue({ code: 'custom', message: 'Nothing to change' })
  }
})
  .meta({ id: 'StockItemPatch' })

const stockItemSchema = z.object({
  id: z.uuid(),
  ingredientId: z.uuid(),
  name: z.string(),
  bestBefore: z.iso.date().nullable(),
  locationCode: z.string(),
  // What is left: the last count and the adjustments after it. Null with `unitCode` when not known.
  quantity: z.number().nullable(),
  unitCode: z.string().nullable(),
}).meta({ id: 'StockItem' })

const stockItemPageSchema = createPageSchema('StockItemPage', stockItemSchema)

const stockItemParametersSchema = z.object({ id: z.uuid() })

type CreateStockItem = z.output<typeof createStockItemSchema>
type StockItem = z.output<typeof stockItemSchema>
type StockItemPage = z.output<typeof stockItemPageSchema>
type StockItemParameters = z.output<typeof stockItemParametersSchema>
type StockItemPatch = z.output<typeof stockItemPatchSchema>

export { createStockItemSchema, stockItemPageSchema, stockItemParametersSchema, stockItemPatchSchema, stockItemSchema }
export type { CreateStockItem, StockItem, StockItemPage, StockItemParameters, StockItemPatch }
