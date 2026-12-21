import { Injectable, NotFoundException } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { Transactions } from '../database/transactions.ts'
import { MAX_VALIDATION_ERRORS, ProblemException } from '../problems/problem.ts'
import type { ValidationError } from '../problems/problem.ts'

import { RecipesRepository } from './recipes.repository.ts'

import type { AsyncReturnType } from 'type-fest'

import type { CreateRecipe, Recipe } from './recipe-schema.ts'

type RecipeDocument = NonNullable<AsyncReturnType<RecipesRepository['findDocument']>>

const toRecipe = ({ categoryIds, ingredients, recipe, steps }: RecipeDocument): Recipe => {
  return {
    id: recipe.id,
    categoryIds,
    cookDuration: recipe.cookDuration.toString(),
    description: recipe.description,
    difficulty: recipe.difficulty,
    ingredients: ingredients.map((line) => {
      return { ingredientId: line.ingredientId, quantity: line.quantity.toNumber(), unitCode: line.unitCode }
    }),
    photoUrl: recipe.photoUrl,
    prepDuration: recipe.prepDuration.toString(),
    servings: recipe.servings,
    steps: steps.map((step) => {
      return { duration: step.duration?.toString() ?? null, instruction: step.instruction }
    }),
    title: recipe.title,
  }
}

@Injectable()
class RecipesService {

  public constructor(
    private readonly recipesRepository: RecipesRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  // An id already taken by another author's recipe is a conflict.
  private async findOwnDocument(principal: SessionPrincipal, id: string | undefined) {
    const document = id === undefined ? undefined : await this.recipesRepository.findDocument(id)

    if (document?.recipe.createdByUserId !== principal.userId) {
      throw new ProblemException('id-conflict')
    }

    return { recipe: toRecipe(document), version: document.recipe.version }
  }

  private async rejectUnusableReferences({ categoryIds, ingredients }: CreateRecipe) {
    const usable = await this.recipesRepository.findUsableReferences({
      categoryIds,
      ingredientIds: ingredients.map((line) => {
        return line.ingredientId
      }),
      unitCodes: ingredients.map((line) => {
        return line.unitCode
      }),
    })
    const errors: ValidationError[] = [
      ...ingredients.flatMap((line, index) => {
        return [
          ...(usable.ingredientIds.has(line.ingredientId) ? [] : [{ detail: 'Unknown ingredient', pointer: `/ingredients/${index}/ingredientId` }]),
          ...(usable.unitCodes.has(line.unitCode) ? [] : [{ detail: 'Unknown unit', pointer: `/ingredients/${index}/unitCode` }]),
        ]
      }),
      ...categoryIds.flatMap((categoryId, index) => {
        return usable.categoryIds.has(categoryId) ? [] : { detail: 'Unknown category', pointer: `/categoryIds/${index}` }
      }),
    ]

    if (errors.length > 0) {
      throw new ProblemException('validation-failed', { errors: errors.slice(0, MAX_VALIDATION_ERRORS) })
    }
  }

  // Creates the recipe, or returns it as it is now when the same author sends its `id` again.
  public async create(principal: SessionPrincipal, input: CreateRecipe) {
    return this.transactions.write(principal, async () => {
      const insertedId = await this.recipesRepository.insertIfAbsent({
        createdByUserId: principal.userId,
        id: input.id,
        cookDuration: input.cookDuration ?? undefined,
        description: input.description,
        difficulty: input.difficulty,
        prepDuration: input.prepDuration ?? undefined,
        servings: input.servings,
        title: input.title,
      })

      if (insertedId === undefined) {
        return { created: false, ...(await this.findOwnDocument(principal, input.id)) }
      }

      await this.rejectUnusableReferences(input)
      await this.recipesRepository.insertComponents(insertedId, input)

      return { created: true, ...(await this.findOwnDocument(principal, insertedId)) }
    })
  }

  // Any session reads a recipe; a deleted one is not found.
  public async find(id: string) {
    const document = await this.transactions.read(async () => {
      return this.recipesRepository.findDocument(id)
    })

    if (document?.recipe.deletedAt !== null) {
      throw new NotFoundException()
    }

    return { recipe: toRecipe(document), version: document.recipe.version }
  }

}

export { RecipesService }
