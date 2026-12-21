import { Injectable, NotFoundException } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { capped } from '../common/capped-instant.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { ShoppingListRepository } from './shopping-list.repository.ts'
import { computeShoppingList } from './shopping-list-calculation.ts'

import type { ShoppingStatus } from './shopping-list-calculation.ts'
import type { ShoppingItemAdded, ShoppingList, ShoppingListQuery, ShownNeed } from './shopping-list-schema.ts'

// Sets the needs to `status`, or back to `PENDING` from `status` when `isSet` is false.
type StatusWrite = { addedNeed: boolean; changedAt: Temporal.Instant; isSet: boolean; needs: ShownNeed[]; status: ShoppingStatus; }

@Injectable()
class ShoppingListService {

  public constructor(
    private readonly shoppingListRepository: ShoppingListRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  private async checkUnits(units: Array<{ pointer: string; unitCode: string; }>) {
    const known = await this.shoppingListRepository.knownUnitCodes(units.map(({ unitCode }) => {
      return unitCode
    }))
    const unknown = units.filter(({ unitCode }) => {
      return !known.has(unitCode)
    })

    if (unknown.length > 0) {
      throw new ProblemException('validation-failed', {
        errors: unknown.map(({ pointer }) => {
          return { detail: 'Unknown unit', pointer }
        }),
      })
    }
  }

  // The item of the user for an ingredient of the catalogue, created on its first write.
  private async ensureItem(principal: SessionPrincipal, ingredientId: string) {
    if (!await this.shoppingListRepository.isIngredient(ingredientId)) {
      throw new NotFoundException()
    }

    return this.shoppingListRepository.ensureItem(principal.userId, ingredientId)
  }

  // Each need is written if more recent than the stored one; needs of meals of other users are left out.
  private async writeStatus(principal: SessionPrincipal, ingredientId: string, { addedNeed, changedAt, isSet, needs, status }: StatusWrite) {
    await this.transactions.write(principal, async () => {
      await this.checkUnits(needs.map(({ unitCode }, index) => {
        return { pointer: `/needs/${index}/unitCode`, unitCode }
      }))

      const itemId = await this.ensureItem(principal, ingredientId)
      const at = capped(changedAt)
      const ownMeals = await this.shoppingListRepository.findOwnMealIds(principal.userId, needs.map(({ mealPlanEntryId }) => {
        return mealPlanEntryId
      }))
      const written = isSet ? status : 'PENDING'
      const undone = isSet ? undefined : status

      await this.shoppingListRepository.setSources(itemId, needs.filter(({ mealPlanEntryId }) => {
        return ownMeals.has(mealPlanEntryId)
      }).map((need) => {
        return { ...need, changedAt: at, status: written }
      }), undone)

      if (addedNeed) {
        await this.shoppingListRepository.setAddedStatus(itemId, { changedAt: at, status: written, undone })
      }
    })
  }

  // Meals from `from` to `to` included, and the needs added by hand.
  public async list(principal: SessionPrincipal, { from, to }: ShoppingListQuery): Promise<ShoppingList> {
    return this.transactions.read(async () => {
      const { userId } = principal
      const [mealNeeds, added, units] = await Promise.all([
        this.shoppingListRepository.findMealNeeds(userId, { from, to }),
        this.shoppingListRepository.findAdded(userId),
        this.shoppingListRepository.findUnits(),
      ])
      const ingredientIds = [...new Set([...mealNeeds, ...added].map(({ ingredientId }) => {
        return ingredientId
      }))]
      const [coverages, ingredients, gramsPerUnit] = await Promise.all([
        this.shoppingListRepository.findCoverages(userId, [...new Set(mealNeeds.map(({ mealPlanEntryId }) => {
          return mealPlanEntryId
        }))]),
        this.shoppingListRepository.findIngredients(userId, ingredientIds),
        this.shoppingListRepository.findGramsPerUnit(ingredientIds),
      ])

      return {
        items: computeShoppingList({
          added,
          coverages,
          gramsPerUnit: new Map(gramsPerUnit.flatMap(({ ingredientId, gramsPerUnit: grams, unitCode }) => {
            return grams === null ? [] : [[`${ingredientId}:${unitCode}`, grams] as const]
          })),
          ingredients: new Map(ingredients.map(({ id, ...ingredient }) => {
            return [id, ingredient]
          })),
          mealNeeds,
          units: new Map(units.map(({ code, ...unit }) => {
            return [code, unit]
          })),
        }),
      }
    })
  }

  /*
   * Sets the need added by hand for an ingredient, if more recent than the stored one. A need removed before comes back
   * to buy.
   */
  public async setAdded(principal: SessionPrincipal, ingredientId: string, { changedAt, quantity, unitCode }: ShoppingItemAdded) {
    await this.transactions.write(principal, async () => {
      if (unitCode !== null) {
        await this.checkUnits([{ pointer: '/unitCode', unitCode }])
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

  public async setRemoved(principal: SessionPrincipal, ingredientId: string, write: Omit<StatusWrite, 'status'>) {
    await this.writeStatus(principal, ingredientId, { ...write, status: 'REMOVED' })
  }

}

export { ShoppingListService }
