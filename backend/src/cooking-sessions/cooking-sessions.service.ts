import { Injectable, NotFoundException } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { capped } from '../common/capped-instant.ts'
import { formatInstant } from '../common/zod/instant-schema.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { CookingSessionsRepository } from './cooking-sessions.repository.ts'

import type { AsyncReturnType } from 'type-fest'

import type { CookingProgress, CookingSession, CreateCookingSession } from './cooking-session-schema.ts'

const VALIDATION_FAILED = 'validation-failed'

type CookingSessionRow = NonNullable<AsyncReturnType<CookingSessionsRepository['findSession']>>

// Positions designate steps only within one version: checks made for an earlier version of the recipe are cleared.
const toCookingSession = (row: CookingSessionRow): CookingSession => {
  const isCurrent = row.recipeVersion === row.currentRecipeVersion

  return {
    id: row.id,
    recipeId: row.recipeId,
    abandonedAt: row.abandonedAt === null ? null : formatInstant(row.abandonedAt),
    checkedIngredientIds: isCurrent ? row.checkedIngredientIds : [],
    checkedStepPositions: isCurrent ? row.checkedStepPositions : [],
    finishedAt: row.finishedAt === null ? null : formatInstant(row.finishedAt),
    recipeVersion: row.currentRecipeVersion,
    servings: row.servings,
  }
}

// A validation error for each value that is not `known`.
const unknownChecks = <Value>(values: Value[], { detail, known, pointer }: { detail: string; known: Set<Value>; pointer: string; }) => {
  return values.entries()
    .filter(([, value]) => {
      return !known.has(value)
    })
    .map(([index]) => {
      return { detail, pointer: `${pointer}/${index}` }
    })
    .toArray()
}

@Injectable()
class CookingSessionsService {

  public constructor(
    private readonly cookingSessionsRepository: CookingSessionsRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  // A session of another user is not found.
  private async findOwn(principal: SessionPrincipal, id: string) {
    const row = await this.cookingSessionsRepository.findSession(id)

    if (row?.userId !== principal.userId) {
      throw new NotFoundException()
    }

    return row
  }

  // The session as it is now, sent again by its creator; an id taken by another user is a conflict.
  private async replayOf(principal: SessionPrincipal, id: string | undefined) {
    const row = id === undefined ? undefined : await this.cookingSessionsRepository.findSession(id)

    if (row?.userId !== principal.userId) {
      throw new ProblemException('id-conflict')
    }

    return { created: false, session: toCookingSession(row) }
  }

  // Abandons the session in progress: its checks are not resumed. Abandoning an ended session changes nothing.
  public async abandon(principal: SessionPrincipal, id: string) {
    await this.transactions.write(principal, async () => {
      await this.findOwn(principal, id)
      await this.cookingSessionsRepository.abandon(id)
    })
  }

  /*
   * Starts cooking the current version of a recipe, or returns the session as it is now when its creator sends its `id`
   * again. Its checks date from the creation time the `id` holds: a change made offline after it is not lost.
   */
  public async create(principal: SessionPrincipal, input: CreateCookingSession) {
    return this.transactions.write(principal, async () => {
      if (input.id !== undefined && await this.cookingSessionsRepository.findSession(input.id) !== undefined) {
        return this.replayOf(principal, input.id)
      }

      const recipe = await this.cookingSessionsRepository.findLiveRecipe(input.recipeId)

      if (recipe === undefined) {
        throw new ProblemException(VALIDATION_FAILED, { errors: [{ detail: 'Unknown recipe', pointer: '/recipeId' }] })
      }

      const insertedId = await this.cookingSessionsRepository.insertIfAbsent({
        id: input.id,
        recipeId: input.recipeId,
        userId: principal.userId,
        recipeVersion: recipe.version,
        servings: input.servings,
      })

      // Only a proposed id is taken here: the same session, sent at the same time, was created first.
      return insertedId === undefined
        ? this.replayOf(principal, input.id)
        : { created: true, session: toCookingSession(await this.findOwn(principal, insertedId)) }
    })
  }

  // The latest session of the caller in progress for the recipe.
  public async findInProgress(principal: SessionPrincipal, recipeId: string) {
    const row = await this.transactions.read(async () => {
      return this.cookingSessionsRepository.findInProgress(principal.userId, recipeId)
    })

    if (row === undefined) {
      throw new NotFoundException()
    }

    return toCookingSession(row)
  }

  // Finishes the session in progress; the session is returned as it is now either way.
  public async finish(principal: SessionPrincipal, id: string, changedAt: Temporal.Instant) {
    return this.transactions.write(principal, async () => {
      await this.findOwn(principal, id)
      await this.cookingSessionsRepository.finish(id, capped(changedAt))

      return toCookingSession(await this.findOwn(principal, id))
    })
  }

  /*
   * Applies the checks if they were made for the current version of the recipe, more recently than the stored ones or
   * over checks of an earlier version. The session is returned as it is now either way.
   */
  public async setProgress(principal: SessionPrincipal, id: string, progress: CookingProgress) {
    return this.transactions.write(principal, async () => {
      const row = await this.findOwn(principal, id)
      const recipe = await this.cookingSessionsRepository.findLiveRecipe(row.recipeId)

      if (recipe?.version === progress.recipeVersion) {
        const errors = [
          ...unknownChecks(progress.checkedIngredientIds, { detail: 'Not an ingredient of the recipe', known: recipe.ingredientIds, pointer: '/checkedIngredientIds' }),
          ...unknownChecks(progress.checkedStepPositions, { detail: 'Not a step of the recipe', known: recipe.stepPositions, pointer: '/checkedStepPositions' }),
        ]

        if (errors.length > 0) {
          throw new ProblemException(VALIDATION_FAILED, { errors })
        }

        await this.cookingSessionsRepository.setProgress(id, { ...progress, changedAt: capped(progress.changedAt) })
      }

      return toCookingSession(await this.findOwn(principal, id))
    })
  }

}

export { CookingSessionsService }
