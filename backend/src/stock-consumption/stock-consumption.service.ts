import { Injectable, NotFoundException } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { capped } from '../common/capped-instant.ts'
import { formatInstant } from '../common/zod/instant-schema.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { toConversionTables } from '../units/unit-conversion.ts'

import { StockConsumptionRepository } from './stock-consumption.repository.ts'
import { toAdjustments, toRecipeStock } from './stock-consumption-calculation.ts'

import type { AsyncReturnType } from 'type-fest'

import type { CreateStockConsumption, RecipeStock, StockConsumption } from './stock-consumption-schema.ts'

type ConsumptionRow = NonNullable<AsyncReturnType<StockConsumptionRepository['findConsumption']>>

const toStockConsumption = (row: ConsumptionRow): StockConsumption => {
  return { id: row.id, recipeId: row.recipeId, occurredAt: formatInstant(row.occurredAt) }
}

@Injectable()
class StockConsumptionService {

  public constructor(
    private readonly stockConsumptionRepository: StockConsumptionRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  // Every unknown reference, refused together. A deleted recipe is known: a consumption sent offline still applies.
  private async checkReferences({ recipeId, items }: CreateStockConsumption) {
    const [recipe, ingredientIds, unitCodes] = await Promise.all([
      this.stockConsumptionRepository.findRecipe(recipeId),
      this.stockConsumptionRepository.knownIngredientIds(items.map(({ ingredientId }) => {
        return ingredientId
      })),
      this.stockConsumptionRepository.knownUnitCodes(items.map(({ unitCode }) => {
        return unitCode
      })),
    ])
    const errors = [
      ...(recipe === undefined ? [{ detail: 'Unknown recipe', pointer: '/recipeId' }] : []),
      ...items.flatMap(({ ingredientId, unitCode }, index) => {
        return [
          ...(ingredientIds.has(ingredientId) ? [] : [{ detail: 'Unknown ingredient', pointer: `/items/${index}/ingredientId` }]),
          ...(unitCodes.has(unitCode) ? [] : [{ detail: 'Unknown unit', pointer: `/items/${index}/unitCode` }]),
        ]
      }),
    ]

    if (errors.length > 0) {
      throw new ProblemException('validation-failed', { errors })
    }
  }

  private async conversionTables(ingredientIds: string[]) {
    const [units, gramsPerUnit] = await Promise.all([
      this.stockConsumptionRepository.findUnits(),
      this.stockConsumptionRepository.findGramsPerUnit(ingredientIds),
    ])

    return toConversionTables(units, gramsPerUnit)
  }

  // The consumption sent again by its creator; an id taken by another user is a conflict, a cancelled one is gone.
  private async replayOf(principal: SessionPrincipal, id: string | undefined) {
    const row = id === undefined ? undefined : await this.stockConsumptionRepository.findConsumption(id)

    if (row?.userId !== principal.userId) {
      throw new ProblemException('id-conflict')
    }

    if (row.cancelledAt !== null) {
      throw new NotFoundException()
    }

    return { consumption: toStockConsumption(row), created: false }
  }

  // The batches are locked: two consumptions do not take the same quantity.
  private async takeFromStock(principal: SessionPrincipal, consumptionId: string, consumed: CreateStockConsumption['items']) {
    const ingredientIds = consumed.map(({ ingredientId }) => {
      return ingredientId
    })
    const [batches, tables] = await Promise.all([
      this.stockConsumptionRepository.findBatches(principal.userId, ingredientIds, { lock: true }),
      this.conversionTables(ingredientIds),
    ])

    await this.stockConsumptionRepository.insertAdjustments(consumptionId, toAdjustments(tables, { batches, consumed }))
  }

  // Undoing again succeeds.
  public async cancel(principal: SessionPrincipal, id: string) {
    await this.transactions.write(principal, async () => {
      const row = await this.stockConsumptionRepository.findConsumption(id)

      if (row?.userId !== principal.userId) {
        throw new NotFoundException()
      }

      await this.stockConsumptionRepository.markCancelled(id)
    })
  }

  /*
   * Takes the ingredients from the batches of the stock, each up to what is left of it, or returns the consumption
   * when its creator sends its `id` again.
   */
  public async create(principal: SessionPrincipal, input: CreateStockConsumption) {
    return this.transactions.write(principal, async () => {
      if (input.id !== undefined && await this.stockConsumptionRepository.findConsumption(input.id) !== undefined) {
        return this.replayOf(principal, input.id)
      }

      await this.checkReferences(input)

      const insertedId = await this.stockConsumptionRepository.insertIfAbsent({
        id: input.id,
        recipeId: input.recipeId,
        userId: principal.userId,
        occurredAt: capped(input.occurredAt),
      })

      // Only a proposed id is taken here: the same consumption, sent at the same time, was created first.
      if (insertedId === undefined) {
        return this.replayOf(principal, input.id)
      }

      await this.takeFromStock(principal, insertedId, input.items)

      const { consumption } = await this.replayOf(principal, insertedId)

      return { consumption, created: true }
    })
  }

  // Each ingredient of a recipe, for `servings`, with what the stock holds and lacks of it. A deleted recipe is not found.
  public async recipeStock(principal: SessionPrincipal, recipeId: string, servings: number): Promise<RecipeStock> {
    return this.transactions.read(async () => {
      const recipe = await this.stockConsumptionRepository.findRecipe(recipeId)

      if (recipe?.deletedAt !== null) {
        throw new NotFoundException()
      }

      const lines = await this.stockConsumptionRepository.findRecipeLines(principal.userId, recipeId)
      const ingredientIds = lines.map(({ ingredientId }) => {
        return ingredientId
      })
      const [batches, tables, listed] = await Promise.all([
        this.stockConsumptionRepository.findBatches(principal.userId, ingredientIds, { lock: false }),
        this.conversionTables(ingredientIds),
        this.stockConsumptionRepository.findListedIngredientIds(principal.userId, ingredientIds),
      ])

      return { items: toRecipeStock(tables, { batches, lines, listed, recipeServings: recipe.servings, servings }) }
    })
  }

}

export { StockConsumptionService }
