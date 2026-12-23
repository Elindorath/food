import { Injectable, NotFoundException } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { capped } from '../common/capped-instant.ts'
import { instantOfUuidv7 } from '../common/zod/client-id-schema.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { toConversionTables } from '../units/unit-conversion.ts'

import { ShoppingListRepository } from './shopping-list.repository.ts'
import { computeShoppingList } from './shopping-list-calculation.ts'

import type { ShoppingStatus } from './shopping-list-calculation.ts'
import type { ShoppingItemAdded, ShoppingList, ShoppingListQuery, ShoppingPutAway, ShoppingRecipeNeeds, ShownNeed } from './shopping-list-schema.ts'

// A code sent at `pointer`.
type Reference = { code: string; pointer: string; }

// Sets the needs to `status`, or back to `PENDING` from `status` when `isSet` is false.
type StatusWrite = { addedNeed: boolean; changedAt: Temporal.Instant; isSet: boolean; needs: ShownNeed[]; recipeNeeds: string[]; status: ShoppingStatus; }

// 422 with every refused reference.
const refuse = (errors: Array<{ detail: string; pointer: string; }>) => {
  if (errors.length > 0) {
    throw new ProblemException('validation-failed', { errors })
  }
}

const needUnits = (needs: ShownNeed[], index: number) => {
  return needs.map(({ unitCode }, needIndex) => {
    return { code: unitCode, pointer: `/items/${index}/needs/${needIndex}/unitCode` }
  })
}

// The locations and units of the items to put away, with where each was sent.
const putAwayReferences = (items: ShoppingPutAway['items']) => {
  return {
    locations: items.map(({ locationCode }, index) => {
      return { code: locationCode, pointer: `/items/${index}/locationCode` }
    }),
    units: items.flatMap(({ needs, unitCode }, index) => {
      return [...(unitCode === null ? [] : [{ code: unitCode, pointer: `/items/${index}/unitCode` }]), ...needUnits(needs, index)]
    }),
  }
}

@Injectable()
class ShoppingListService {

  public constructor(
    private readonly shoppingListRepository: ShoppingListRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  // The live recipe and every unknown ingredient and unit, refused together.
  private async checkRecipeNeedReferences({ recipeId, items }: ShoppingRecipeNeeds) {
    const [recipe, ingredientIds] = await Promise.all([
      this.shoppingListRepository.findRecipe(recipeId),
      this.shoppingListRepository.knownIngredientIds(items.map(({ ingredientId }) => {
        return ingredientId
      })),
    ])

    refuse([
      ...((recipe?.deletedAt === null) ? [] : [{ detail: 'Unknown recipe', pointer: '/recipeId' }]),
      ...items.flatMap(({ ingredientId }, index) => {
        return ingredientIds.has(ingredientId) ? [] : { detail: 'Unknown ingredient', pointer: `/items/${index}/ingredientId` }
      }),
    ])

    await this.checkReferences({
      units: items.map(({ unitCode }, index) => {
        return { code: unitCode, pointer: `/items/${index}/unitCode` }
      }),
    })
  }

  // Every unknown unit and location, refused together.
  private async checkReferences({ locations = [], units }: { units: Reference[]; locations?: Reference[]; }) {
    const codesOf = (references: Reference[]) => {
      return references.map(({ code }) => {
        return code
      })
    }

    const [knownUnits, knownLocations] = await Promise.all([
      this.shoppingListRepository.knownUnitCodes(codesOf(units)),
      locations.length === 0 ? new Set<string>() : this.shoppingListRepository.knownLocationCodes(codesOf(locations)),
    ])

    refuse([
      ...units.filter(({ code }) => {
        return !knownUnits.has(code)
      }).map(({ pointer }) => {
        return { detail: 'Unknown unit', pointer }
      }),
      ...locations.filter(({ code }) => {
        return !knownLocations.has(code)
      }).map(({ pointer }) => {
        return { detail: 'Unknown location', pointer }
      }),
    ])
  }

  // The item of the user for an ingredient of the catalogue, created on its first write.
  private async ensureItem(principal: SessionPrincipal, ingredientId: string) {
    if (!await this.shoppingListRepository.isIngredient(ingredientId)) {
      throw new NotFoundException()
    }

    return this.shoppingListRepository.ensureItem(principal.userId, ingredientId)
  }

  // Each need is written if more recent than the stored one; needs of meals of other users are left out.
  private async setNeedStatus(principal: SessionPrincipal, itemId: string, { changedAt, isSet, needs, status }: Omit<StatusWrite, 'addedNeed' | 'recipeNeeds'>) {
    const ownMeals = await this.shoppingListRepository.findOwnMealIds(principal.userId, needs.map(({ mealPlanEntryId }) => {
      return mealPlanEntryId
    }))

    await this.shoppingListRepository.setSources(itemId, needs.filter(({ mealPlanEntryId }) => {
      return ownMeals.has(mealPlanEntryId)
    }).map((need) => {
      return { ...need, changedAt, status: isSet ? status : 'PENDING' }
    }), isSet ? undefined : status)
  }

  // A batch proposed again by its creator is left as it is; an id taken by another user is a conflict.
  private async storeBatch(principal: SessionPrincipal, item: ShoppingPutAway['items'][number]) {
    const createdAt = capped(instantOfUuidv7(item.stockItemId))
    const isInserted = await this.shoppingListRepository.insertStockItemIfAbsent({
      id: item.stockItemId,
      ingredientId: item.ingredientId,
      userId: principal.userId,
      bestBefore: null,
      bestBeforeChangedAt: createdAt,
      locationChangedAt: createdAt,
      locationCode: item.locationCode,
      quantity: item.quantity,
      quantityChangedAt: createdAt,
      unitCode: item.unitCode,
    })

    if (!isInserted && await this.shoppingListRepository.findStockItemOwner(item.stockItemId) !== principal.userId) {
      throw new ProblemException('id-conflict')
    }
  }

  private async writeStatus(principal: SessionPrincipal, ingredientId: string, { addedNeed, changedAt, isSet, needs, recipeNeeds, status }: StatusWrite) {
    await this.transactions.write(principal, async () => {
      await this.checkReferences({
        units: needs.map(({ unitCode }, index) => {
          return { code: unitCode, pointer: `/needs/${index}/unitCode` }
        }),
      })

      const itemId = await this.ensureItem(principal, ingredientId)
      const at = capped(changedAt)

      await this.setNeedStatus(principal, itemId, { changedAt: at, isSet, needs, status })
      await this.shoppingListRepository.setRecipeNeedStatus(itemId, {
        changedAt: at,
        recipeIds: recipeNeeds,
        status: isSet ? status : 'PENDING',
        undone: isSet ? undefined : status,
      })

      if (addedNeed) {
        await this.shoppingListRepository.setAddedStatus(itemId, { changedAt: at, status: isSet ? status : 'PENDING', undone: isSet ? undefined : status })
      }
    })
  }

  // Meals from `from` to `to` included, and the needs added by hand.
  public async list(principal: SessionPrincipal, { from, to }: ShoppingListQuery): Promise<ShoppingList> {
    return this.transactions.read(async () => {
      const { userId } = principal
      const [mealNeeds, added, recipeNeeds, units] = await Promise.all([
        this.shoppingListRepository.findMealNeeds(userId, { from, to }),
        this.shoppingListRepository.findAdded(userId),
        this.shoppingListRepository.findRecipeNeeds(userId),
        this.shoppingListRepository.findUnits(),
      ])
      const ingredientIds = [...new Set([...mealNeeds, ...added, ...recipeNeeds].map(({ ingredientId }) => {
        return ingredientId
      }))]
      const [coverages, ingredients, gramsPerUnit, stock] = await Promise.all([
        this.shoppingListRepository.findCoverages(userId, [...new Set(mealNeeds.map(({ mealPlanEntryId }) => {
          return mealPlanEntryId
        }))]),
        this.shoppingListRepository.findIngredients(userId, ingredientIds),
        this.shoppingListRepository.findGramsPerUnit(ingredientIds),
        this.shoppingListRepository.findStock(userId, ingredientIds),
      ])

      return computeShoppingList({
        ...toConversionTables(units, gramsPerUnit),
        added,
        coverages,
        ingredients: new Map(ingredients.map(({ id, ...ingredient }) => {
          return [id, ingredient]
        })),
        mealNeeds,
        recipeNeeds,
        stock,
      })
    })
  }

  /*
   * Stores checked items as new batches of the stock. Their needs checked go back to `PENDING`, which the stock now
   * covers, and their needs added by hand or from recipes are removed: the purchase is not counted twice.
   */
  public async putAway(principal: SessionPrincipal, { changedAt, items }: ShoppingPutAway) {
    await this.transactions.write(principal, async () => {
      await this.checkReferences(putAwayReferences(items))

      const at = capped(changedAt)

      await Promise.all(items.map(async (item) => {
        const itemId = await this.ensureItem(principal, item.ingredientId)

        await this.storeBatch(principal, item)
        await this.setNeedStatus(principal, itemId, { changedAt: at, isSet: false, needs: item.needs, status: 'CHECKED' })
        await this.shoppingListRepository.setRecipeNeedStatus(itemId, { changedAt: at, recipeIds: item.recipeNeeds, status: 'REMOVED', undone: 'CHECKED' })

        if (item.addedNeed) {
          await this.shoppingListRepository.setAddedStatus(itemId, { changedAt: at, status: 'REMOVED', undone: 'CHECKED' })
        }
      }))
    })
  }

  /*
   * Sets the need added by hand for an ingredient, if more recent than the stored one. A need removed before comes back
   * to buy.
   */
  public async setAdded(principal: SessionPrincipal, ingredientId: string, { changedAt, quantity, unitCode }: ShoppingItemAdded) {
    await this.transactions.write(principal, async () => {
      if (unitCode !== null) {
        await this.checkReferences({ units: [{ code: unitCode, pointer: '/unitCode' }] })
      }

      const itemId = await this.ensureItem(principal, ingredientId)
      const at = capped(changedAt)

      if (await this.shoppingListRepository.setAdded(itemId, { changedAt: at, quantity, unitCode })) {
        await this.shoppingListRepository.setAddedStatus(itemId, { changedAt: at, status: 'PENDING', undone: 'REMOVED' })
      }
    })
  }

  public async setChecked(principal: SessionPrincipal, ingredientId: string, write: Omit<StatusWrite, 'status'>) {
    await this.writeStatus(principal, ingredientId, { ...write, status: 'CHECKED' })
  }

  // Adds to buy what a recipe misses, or its new quantity, for each ingredient whose stored need is older.
  public async setRecipeNeeds(principal: SessionPrincipal, input: ShoppingRecipeNeeds) {
    await this.transactions.write(principal, async () => {
      await this.checkRecipeNeedReferences(input)

      const at = capped(input.changedAt)

      await Promise.all(input.items.map(async ({ ingredientId, quantity, unitCode }) => {
        const itemId = await this.shoppingListRepository.ensureItem(principal.userId, ingredientId)

        await this.shoppingListRepository.setRecipeNeed(itemId, { recipeId: input.recipeId, changedAt: at, quantity, unitCode })
      }))
    })
  }

  public async setRemoved(principal: SessionPrincipal, ingredientId: string, write: Omit<StatusWrite, 'status'>) {
    await this.writeStatus(principal, ingredientId, { ...write, status: 'REMOVED' })
  }

}

export { ShoppingListService }
