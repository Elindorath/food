import { QueryBuilder } from 'drizzle-orm/pg-core'
import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { coalesce } from 'drizzle-pg-dialect/coalesce/coalesce'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { eq, gt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { aggregateSubquery } from 'drizzle-pg-dialect/scalar-subquery/scalar-subquery'
import { sum } from 'drizzle-pg-dialect/sum/sum'

import { stockAdjustmentTable } from '../database/schema/stock-adjustment-table.ts'
import { stockConsumptionTable } from '../database/schema/stock-consumption-table.ts'
import { stockItemTable } from '../database/schema/stock-item-table.ts'

const queryBuilder = new QueryBuilder({ casing: 'snake_case' })

// Adjustments of the batch that occurred after its last count, in its unit, and are not cancelled.
const adjustmentsAfterCount = aggregateSubquery(
  queryBuilder
    .select({ value: sum(stockAdjustmentTable.quantity) })
    .from(stockAdjustmentTable)
    .innerJoin(stockConsumptionTable, queryCondition(eq(stockConsumptionTable.id, stockAdjustmentTable.stockConsumptionId)))
    .where(queryCondition(and(
      eq(stockAdjustmentTable.stockItemId, stockItemTable.id),
      eq(stockAdjustmentTable.unitCode, stockItemTable.unitCode),
      isNull(stockConsumptionTable.cancelledAt),
      gt(stockConsumptionTable.occurredAt, stockItemTable.quantityChangedAt),
    ))),
)

// What is left of a batch: its last count and the adjustments after it. `null` when the quantity is not known.
const stockLeft = add(stockItemTable.quantity, coalesce(adjustmentsAfterCount, new Decimal(0)))

// A batch with something left, or whose quantity is not known.
const withStockLeft = or(isNull(stockItemTable.quantity), gt(stockLeft, new Decimal(0)))

export { stockLeft, withStockLeft }
