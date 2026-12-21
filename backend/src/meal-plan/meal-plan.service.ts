import { Injectable, NotFoundException } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { instantOfUuidv7 } from '../common/zod/client-id-schema.ts'
import { plainDateSchema } from '../common/zod/plain-date-schema.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { toRecipeSummary } from '../recipes/recipe-summary-selection.ts'

import { MealPlanRepository } from './meal-plan.repository.ts'
import { mealSlotSchema } from './meal-plan-schema.ts'

import type { AsyncReturnType } from 'type-fest'

import type { CreateMealPlanEntry, MealPlanEntry, MealPlanEntryPage, MealPlanEntryPatch, MealPlanQuery } from './meal-plan-schema.ts'

type MealPlanEntryRow = NonNullable<AsyncReturnType<MealPlanRepository['findEntry']>>

const toMealPlanEntry = (row: MealPlanEntryRow): MealPlanEntry => {
  return {
    id: row.id,
    date: row.date.toString(),
    recipe: toRecipeSummary(row.recipe),
    recipeArchived: row.recipeDeletedAt !== null,
    servings: row.servings,
    slot: row.slot,
  }
}

// A cursor written for another range is refused.
const positionSchemaOf = ({ from, to }: Pick<MealPlanQuery, 'from' | 'to'>) => {
  return z.object({
    id: z.uuid(),
    date: plainDateSchema,
    from: z.literal(from.toString()),
    rank: z.int(),
    retired: z.boolean(),
    slot: mealSlotSchema,
    to: z.literal(to.toString()),
  })
}

// A client time is capped at the server's: a clock ahead cannot win for good.
const capped = (instant: Temporal.Instant) => {
  const serverNow = Temporal.Now.instant()

  return Temporal.Instant.compare(instant, serverNow) > 0 ? serverNow : instant
}

@Injectable()
class MealPlanService {

  public constructor(
    private readonly mealPlanRepository: MealPlanRepository,
    private readonly transactions: Transactions,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  // A meal of another user, or deleted, is not found.
  private async findOwnLive(principal: SessionPrincipal, id: string) {
    const row = await this.mealPlanRepository.findEntry(id)

    if (row?.userId !== principal.userId || row.deletedAt !== null) {
      throw new NotFoundException()
    }

    return toMealPlanEntry(row)
  }

  // The meal as it is now, sent again by its creator; an id taken by another user is a conflict.
  private async replayOf(principal: SessionPrincipal, id: string | undefined) {
    const row = id === undefined ? undefined : await this.mealPlanRepository.findEntry(id)

    if (row?.userId !== principal.userId) {
      throw new ProblemException('id-conflict')
    }

    if (row.deletedAt !== null) {
      throw new NotFoundException()
    }

    return { created: false, entry: toMealPlanEntry(row) }
  }

  /*
   * Plans a recipe, or returns the meal as it is now when its creator sends its `id` again.
   * Its changes date from the creation time the `id` holds: a change made offline after it is not lost.
   */
  public async create(principal: SessionPrincipal, input: CreateMealPlanEntry) {
    return this.transactions.write(principal, async () => {
      if (input.id !== undefined && await this.mealPlanRepository.findEntry(input.id) !== undefined) {
        return this.replayOf(principal, input.id)
      }

      if (!await this.mealPlanRepository.isLiveRecipe(input.recipeId)) {
        throw new ProblemException('validation-failed', { errors: [{ detail: 'Unknown recipe', pointer: '/recipeId' }] })
      }

      const createdAt = capped(input.id === undefined ? Temporal.Now.instant() : instantOfUuidv7(input.id))
      const insertedId = await this.mealPlanRepository.insertIfAbsent({
        id: input.id,
        recipeId: input.recipeId,
        userId: principal.userId,
        date: input.date,
        placementChangedAt: createdAt,
        servings: input.servings,
        servingsChangedAt: createdAt,
        slot: input.slot,
      })

      // Only a proposed id is taken here: the same meal, sent at the same time, was created first.
      return insertedId === undefined
        ? this.replayOf(principal, input.id)
        : { created: true, entry: await this.findOwnLive(principal, insertedId) }
    })
  }

  // Deleting again succeeds.
  public async delete(principal: SessionPrincipal, id: string) {
    await this.transactions.write(principal, async () => {
      const row = await this.mealPlanRepository.findEntry(id)

      if (row?.userId !== principal.userId) {
        throw new NotFoundException()
      }

      await this.mealPlanRepository.markDeleted(id)
    })
  }

  public async list(principal: SessionPrincipal, { cursor, from, limit, to }: MealPlanQuery): Promise<MealPlanEntryPage> {
    const position = this.pageCursors.read(cursor, positionSchemaOf({ from, to }))
    const rows = await this.transactions.read(async () => {
      return this.mealPlanRepository.findPlanned(principal.userId, { from, to }, { after: position, limit: limit + 1 })
    })
    const { items, nextCursor } = this.pageCursors.page(rows, limit, (row) => {
      return { id: row.id, date: row.date.toString(), from: from.toString(), rank: row.rank, retired: row.retired, slot: row.slot, to: to.toString() }
    })

    return {
      items: items.map((row) => {
        return toMealPlanEntry(row)
      }),
      nextCursor,
    }
  }

  // Each change applies if it is more recent than the stored one; the meal is returned as it is now either way.
  public async update(principal: SessionPrincipal, id: string, { changedAt, date, servings, slot }: MealPlanEntryPatch) {
    return this.transactions.write(principal, async () => {
      await this.findOwnLive(principal, id)

      const at = capped(changedAt)

      if (date !== undefined && slot !== undefined) {
        await this.mealPlanRepository.movePlacement(id, { changedAt: at, date, slot })
      }

      if (servings !== undefined) {
        await this.mealPlanRepository.setServings(id, { changedAt: at, servings })
      }

      return this.findOwnLive(principal, id)
    })
  }

}

export { MealPlanService }
