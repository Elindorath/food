import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { isAlreadyApplied } from '../concurrency/merge-patch.ts'
import type { Json } from '../concurrency/merge-patch.ts'
import { Transactions } from '../database/transactions.ts'
import { photoUrlOf } from '../photos/photo-url.ts'
import { MAX_VALIDATION_ERRORS, ProblemException } from '../problems/problem.ts'
import type { ValidationError } from '../problems/problem.ts'

import { RecipesRepository } from './recipes.repository.ts'
import { requireAuthor } from './recipe-policy.ts'

import type { AsyncReturnType } from 'type-fest'

import type { RecipePolicy } from './recipe-policy.ts'
import type { CreateRecipe, Recipe, RecipePatch } from './recipe-schema.ts'

type RecipeDocument = NonNullable<AsyncReturnType<RecipesRepository['findDocument']>>

// What a new recipe, or the patch of `recipeId`, refers to.
type References = Pick<CreateRecipe, 'ingredients' | 'photoId'> & { dishTypeCode: string | undefined; recipeId: string | undefined; }

const toRecipe = ({ ingredients, recipe, steps }: RecipeDocument): Recipe => {
  return {
    authorId: recipe.createdByUserId,
    id: recipe.id,
    photoId: recipe.photoId,
    cookDuration: recipe.cookDuration.toString(),
    description: recipe.description,
    difficulty: recipe.difficulty,
    dishTypeCode: recipe.dishTypeCode,
    ingredients: ingredients.map((line) => {
      return { ingredientId: line.ingredientId, quantity: line.quantity.toNumber(), unitCode: line.unitCode }
    }),
    photoUrl: photoUrlOf(recipe.photoId, 'large'),
    prepDuration: recipe.prepDuration.toString(),
    servings: recipe.servings,
    steps: steps.map((step) => {
      return { duration: step.duration?.toString() ?? null, instruction: step.instruction }
    }),
    title: recipe.title,
  }
}

// `null` clears a duration of the recipe row: it becomes `PT0S`, its column default.
const orNoDuration = (duration: Temporal.Duration | null | undefined) => {
  return duration === null ? new Temporal.Duration() : duration
}

// The members `patch` sets, as `toRecipe` gives them, for `isAlreadyApplied`.
const toRecipeMembers = (patch: RecipePatch) => {
  const members: { [name: string]: Json | undefined; } = {
    photoId: patch.photoId,
    cookDuration: orNoDuration(patch.cookDuration)?.toString(),
    description: patch.description,
    difficulty: patch.difficulty,
    dishTypeCode: patch.dishTypeCode,
    ingredients: patch.ingredients?.map((line) => {
      return { ingredientId: line.ingredientId, quantity: line.quantity.toNumber(), unitCode: line.unitCode }
    }),
    prepDuration: orNoDuration(patch.prepDuration)?.toString(),
    servings: patch.servings,
    steps: patch.steps?.map((step) => {
      return { duration: step.duration?.toString() ?? null, instruction: step.instruction }
    }),
    title: patch.title,
  }

  return Object.fromEntries(Object.entries(members).filter((member): member is [string, Json] => {
    return member[1] !== undefined
  }))
}

// An unknown ingredient has its own error: its unit is only checked to exist.
const unitErrors = (
  usable: AsyncReturnType<RecipesRepository['findUsableReferences']>,
  { ingredientId, unitCode }: { ingredientId: string; unitCode: string; },
  pointer: string,
) => {
  if (!usable.unitCodes.has(unitCode)) {
    return [{ detail: 'Unknown unit', pointer }]
  }

  const isMeasured = !usable.ingredientIds.has(ingredientId) || usable.ingredientUnits.has(`${ingredientId}:${unitCode}`)

  return isMeasured ? [] : [{ detail: 'Not a unit of the ingredient', pointer }]
}

const preconditionFailed = () => {
  return new HttpException('Precondition Failed', HttpStatus.PRECONDITION_FAILED)
}

@Injectable()
class RecipesService {

  public constructor(
    private readonly recipesRepository: RecipesRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  // Writes `patch` over the recipe read at `version`. A reference the patch leaves out is kept, even retired since.
  private async applyPatch(principal: SessionPrincipal, { id, photoId, version }: RecipeDocument['recipe'], patch: RecipePatch) {
    await this.rejectUnusableReferences(principal, { photoId: patch.photoId, recipeId: id, dishTypeCode: patch.dishTypeCode, ingredients: patch.ingredients ?? [] })

    const nextVersion = await this.recipesRepository.updateRoot(id, version, {
      photoId: patch.photoId,
      cookDuration: orNoDuration(patch.cookDuration),
      description: patch.description,
      difficulty: patch.difficulty,
      dishTypeCode: patch.dishTypeCode,
      prepDuration: orNoDuration(patch.prepDuration),
      servings: patch.servings,
      title: patch.title,
    })

    // Another write since the recipe was read.
    if (nextVersion === undefined) {
      throw preconditionFailed()
    }

    await this.recipesRepository.replaceComponents(id, patch)

    if (photoId !== null && patch.photoId !== undefined && patch.photoId !== photoId) {
      await this.recipesRepository.deletePhoto(photoId)
    }

    return { recipe: toRecipe(await this.findLiveDocument(id)), version: nextVersion }
  }

  // A recipe deleted or absent is not found.
  private async findLiveDocument(id: string) {
    const document = await this.recipesRepository.findDocument(id)

    if (document?.recipe.deletedAt !== null) {
      throw new NotFoundException()
    }

    return document
  }

  // An id already taken by another author's recipe is a conflict.
  private async findOwnDocument(principal: SessionPrincipal, id: string | undefined) {
    const document = id === undefined ? undefined : await this.recipesRepository.findDocument(id)

    if (document?.recipe.createdByUserId !== principal.userId) {
      throw new ProblemException('id-conflict')
    }

    return { recipe: toRecipe(document), version: document.recipe.version }
  }

  // `dishTypeCode` and `photoId` left out are not checked.
  private async rejectUnusableReferences(principal: SessionPrincipal, { photoId, recipeId, dishTypeCode, ingredients }: References) {
    const usable = await this.recipesRepository.findUsableReferences({
      dishTypeCodes: dishTypeCode === undefined ? [] : [dishTypeCode],
      ingredientIds: ingredients.map((line) => {
        return line.ingredientId
      }),
      unitCodes: ingredients.map((line) => {
        return line.unitCode
      }),
    })
    const isUnknownDishType = dishTypeCode !== undefined && !usable.dishTypeCodes.has(dishTypeCode)
    const isUsablePhoto = photoId === undefined || photoId === null || await this.recipesRepository.isUsablePhoto(photoId, { recipeId, userId: principal.userId })
    const errors: ValidationError[] = [
      ...ingredients.flatMap((line, index) => {
        return [
          ...(usable.ingredientIds.has(line.ingredientId) ? [] : [{ detail: 'Unknown ingredient', pointer: `/ingredients/${index}/ingredientId` }]),
          ...unitErrors(usable, line, `/ingredients/${index}/unitCode`),
        ]
      }),
      ...(isUnknownDishType ? [{ detail: 'Unknown dish type', pointer: '/dishTypeCode' }] : []),
      ...(isUsablePhoto ? [] : [{ detail: 'Not a photo the author sent for this recipe', pointer: '/photoId' }]),
    ]

    if (errors.length > 0) {
      throw new ProblemException('validation-failed', { errors: errors.slice(0, MAX_VALIDATION_ERRORS) })
    }
  }

  // Creates the recipe, or returns it as it is now when the same author sends its `id` again.
  public async create(principal: SessionPrincipal, input: CreateRecipe) {
    return this.transactions.write(principal, async () => {
      if (input.id !== undefined && await this.recipesRepository.findDocument(input.id) !== undefined) {
        return { created: false, ...(await this.findOwnDocument(principal, input.id)) }
      }

      await this.rejectUnusableReferences(principal, { ...input, recipeId: input.id })

      const insertedId = await this.recipesRepository.insertIfAbsent({
        createdByUserId: principal.userId,
        id: input.id,
        photoId: input.photoId,
        cookDuration: input.cookDuration ?? undefined,
        description: input.description,
        difficulty: input.difficulty,
        dishTypeCode: input.dishTypeCode,
        prepDuration: input.prepDuration ?? undefined,
        servings: input.servings,
        title: input.title,
      })

      // A recipe took the id since it was looked up.
      if (insertedId === undefined) {
        return { created: false, ...(await this.findOwnDocument(principal, input.id)) }
      }

      await this.recipesRepository.insertComponents(insertedId, input)

      return { created: true, ...(await this.findOwnDocument(principal, insertedId)) }
    })
  }

  // Only its author deletes a recipe, unless `policy` says otherwise, and its photo with it. Deleting it again succeeds.
  public async delete(principal: SessionPrincipal, id: string, policy: RecipePolicy = requireAuthor) {
    await this.transactions.write(principal, async () => {
      const document = await this.recipesRepository.findDocument(id)

      if (document === undefined) {
        throw new NotFoundException()
      }

      policy(principal, document.recipe)
      await this.recipesRepository.markDeleted(id)

      if (document.recipe.photoId !== null) {
        await this.recipesRepository.deletePhoto(document.recipe.photoId)
      }
    })
  }

  // Any session reads a recipe; a deleted one is not found.
  public async find(id: string) {
    const document = await this.transactions.read(async () => {
      return this.findLiveDocument(id)
    })

    return { recipe: toRecipe(document), version: document.recipe.version }
  }

  /*
   * Applies `patch` if the recipe is still at one of `versions`, the versions the caller last read. Only its author does,
   * unless `policy` says otherwise.
   * A patch that changes nothing returns the recipe as it is, whatever its version: the retry of an update whose response was lost.
   */
  public async update(principal: SessionPrincipal, { id, patch, versions }: { id: string; patch: RecipePatch; versions: number[]; }, policy: RecipePolicy = requireAuthor) {
    return this.transactions.write(principal, async () => {
      const document = await this.findLiveDocument(id)

      policy(principal, document.recipe)

      const current = toRecipe(document)
      const { version } = document.recipe

      if (isAlreadyApplied(current, toRecipeMembers(patch))) {
        return { recipe: current, version }
      }

      if (!versions.includes(version)) {
        throw preconditionFailed()
      }

      return this.applyPatch(principal, document.recipe, patch)
    })
  }

}

export { RecipesService }
