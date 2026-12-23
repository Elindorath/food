import { Injectable } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { maxDietRankOf } from '../recipes/food-preference-schema.ts'
import { toRecipeSummary } from '../recipes/recipe-summary-selection.ts'

import { RecipeIdeasRepository } from './recipe-ideas.repository.ts'
import { IDEA_LIMIT } from './recipe-idea-schema.ts'

import type { RecipeIdeaQuery, RecipeIdeas } from './recipe-idea-schema.ts'

// A recipe cooked or planned less than this ago is not an idea.
const RECENT = Temporal.Duration.from({ days: 14 })
// A batch to use within this time is used first, as on the home of the app.
const EXPIRING = Temporal.Duration.from({ days: 3 })

@Injectable()
class RecipeIdeasService {

  public constructor(private readonly recipeIdeasRepository: RecipeIdeasRepository) {
    // Dependencies are parameter properties.
  }

  public async list({ userId }: SessionPrincipal, { diet, today, ...exclusions }: RecipeIdeaQuery): Promise<RecipeIdeas> {
    const rows = await this.recipeIdeasRepository.find({
      ...exclusions,
      userId,
      cookedAfter: Temporal.Now.instant().subtract({ hours: RECENT.total('hours') }),
      expiringUntil: today.add(EXPIRING),
      maxDietRank: maxDietRankOf(diet),
      plannedAfter: today.subtract(RECENT),
    }, IDEA_LIMIT)

    return {
      items: rows.map((row) => {
        return toRecipeSummary(row)
      }),
    }
  }

}

export { RecipeIdeasService }
