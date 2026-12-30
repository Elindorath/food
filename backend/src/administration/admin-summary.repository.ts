import { Injectable } from '@nestjs/common'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { count } from 'drizzle-pg-dialect/count/count'
import { distinct } from 'drizzle-pg-dialect/distinct/distinct'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

import { DrizzleService } from '../database/drizzle.service.ts'
import { ingredientAllergenTable } from '../database/schema/ingredient-allergen-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'

@Injectable()
class AdminSummaryRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  public async countIngredients() {
    const { database } = this.drizzleService
    const [ingredients] = await database
      .select({ ingredientCount: count(), unknownDietCount: count().filter(isNull(ingredientTable.dietRank)) })
      .from(ingredientTable)
    const [allergens] = await database
      .select({ value: count(distinct(ingredientAllergenTable.ingredientId)) })
      .from(ingredientAllergenTable)
      .where(queryCondition(eq(ingredientAllergenTable.isCertain, false)))

    return {
      ingredientCount: ingredients?.ingredientCount ?? 0,
      unknownAllergenCount: allergens?.value ?? 0,
      unknownDietCount: ingredients?.unknownDietCount ?? 0,
    }
  }

  public async countRecipes() {
    const [row] = await this.drizzleService.database.select({ value: count() }).from(recipeTable)
      .where(queryCondition(isNull(recipeTable.deletedAt)))

    return row?.value ?? 0
  }

}

export { AdminSummaryRepository }
