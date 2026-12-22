import { Injectable, NotFoundException } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { capped } from '../common/capped-instant.ts'
import { Transactions } from '../database/transactions.ts'

import { RecipeRatingsRepository } from './recipe-ratings.repository.ts'

import type { RecipeRating, RecipeRatingWrite } from './recipe-rating-schema.ts'

type RatingRow = NonNullable<Awaited<ReturnType<RecipeRatingsRepository['findRating']>>>

const toRecipeRating = (recipeId: string, row: RatingRow): RecipeRating => {
  return {
    recipeId,
    ratingAverage: row.averageRating?.toNumber() ?? null,
    ratingCount: row.ratingCount,
    remark: row.remark,
    value: row.value,
  }
}

@Injectable()
class RecipeRatingsService {

  public constructor(
    private readonly recipeRatingsRepository: RecipeRatingsRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  public async find(principal: SessionPrincipal, recipeId: string) {
    const row = await this.transactions.read(async () => {
      return this.recipeRatingsRepository.findRating(principal.userId, recipeId)
    })

    if (row === undefined) {
      throw new NotFoundException()
    }

    return toRecipeRating(recipeId, row)
  }

  // Rates a live recipe, changes the rating or removes it, if more recent than the stored change; returns the rating as it is now.
  public async set(principal: SessionPrincipal, recipeId: string, { changedAt, remark, value }: RecipeRatingWrite) {
    const row = await this.transactions.write(principal, async () => {
      if (!await this.recipeRatingsRepository.isLiveRecipe(recipeId)) {
        throw new NotFoundException()
      }

      await this.recipeRatingsRepository.setRating(principal.userId, recipeId, { changedAt: capped(changedAt), remark, value })

      return this.recipeRatingsRepository.findRating(principal.userId, recipeId)
    })

    if (row === undefined) {
      throw new NotFoundException()
    }

    return toRecipeRating(recipeId, row)
  }

}

export { RecipeRatingsService }
