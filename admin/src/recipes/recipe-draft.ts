import { toDuration, toMinutes } from '@/utils/duration'
import { parseNumberText, toNumberText } from '@/utils/number-text'

import type { Ingredient } from '@/api/gen/types/Ingredient'
import type { Recipe } from '@/api/gen/types/Recipe'
import type { RecipePatch } from '@/api/gen/types/RecipePatch'

/** A line shown in the form; `key` tells it apart while lines are added and removed. */
type IngredientLine = { ingredient: Ingredient; key: string; quantity: string; unitCode: string; }


/** What the fields of the form hold. */
type RecipeDraft = {
  cookMinutes: string;
  description: string;
  difficulty: string;
  dishTypeCode: string;
  hasPhoto: boolean;
  ingredients: IngredientLine[];
  prepMinutes: string;
  servings: string;
  steps: StepLine[];
  title: string;
}

type StepLine = { instruction: string; key: string; minutes: string; }

const MAX_DIFFICULTY = 5
const MAX_SERVINGS = 100

/** The fields to correct before the recipe can be saved, by the name of their member. */
const invalidMembersOf = (draft: RecipeDraft, initial: RecipeDraft) => {
  const initialMinutes = new Map(initial.steps.map(({ key, minutes }) => {
    return [key, minutes]
  }))
  const checks = {
    cookMinutes: isMinutesText(draft.cookMinutes, initial.cookMinutes),
    difficulty: isWholeNumber(draft.difficulty, MAX_DIFFICULTY),
    ingredients: draft.ingredients.every(({ quantity }) => {
      return isQuantityText(quantity)
    }),
    prepMinutes: isMinutesText(draft.prepMinutes, initial.prepMinutes),
    servings: isWholeNumber(draft.servings, MAX_SERVINGS),
    steps: draft.steps.every(({ instruction, key, minutes }) => {
      return instruction.trim() !== '' && isMinutesText(minutes, initialMinutes.get(key))
    }),
    title: draft.title.trim() !== '',
  }

  return new Set(Object.entries(checks).filter(([, isValid]) => {
    return !isValid
  }).map(([member]) => {
    return member
  }))
}

/** A number of minutes, without decimals; or nothing. */
const isMinutesText = (text: string, initial?: string) => {
  const value = parseNumberText(text)

  return value === null || text === initial || (Number.isSafeInteger(value) && value >= 0)
}

const isQuantityText = (text: string) => {
  const value = parseNumberText(text)

  return value !== null && value > 0
}

const isSame = (left: unknown, right: unknown) => {
  return JSON.stringify(left) === JSON.stringify(right)
}

const isWholeNumber = (text: string, max: number) => {
  const value = parseNumberText(text)

  return value !== null && Number.isSafeInteger(value) && value >= 1 && value <= max
}

const toDraft = (recipe: Recipe, ingredients: readonly Ingredient[]): RecipeDraft => {
  const ingredientById = new Map(ingredients.map((ingredient) => {
    return [ingredient.id, ingredient]
  }))

  return {
    cookMinutes: toMinutesText(recipe.cookDuration),
    description: recipe.description ?? '',
    difficulty: String(recipe.difficulty),
    dishTypeCode: recipe.dishTypeCode,
    hasPhoto: recipe.photoId !== null,
    ingredients: recipe.ingredients.map(({ ingredientId, quantity, unitCode }) => {
      const ingredient = ingredientById.get(ingredientId)

      if (ingredient === undefined) {
        // Saving the recipe without it would drop the line.
        throw new TypeError(`The API did not give the ingredient ${ingredientId}`)
      }

      return { ingredient, key: ingredientId, quantity: toNumberText(quantity), unitCode }
    }),
    prepMinutes: toMinutesText(recipe.prepDuration),
    servings: String(recipe.servings),
    steps: recipe.steps.map((step) => {
      return toStepLine(step)
    }),
    title: recipe.title,
  }
}

const toMinutesText = (duration: string | null) => {
  const minutes = toMinutes(duration)

  return minutes === 0 ? '' : toNumberText(minutes)
}

/** The duration typed, or the one read when its text was left as it was: it may count seconds, which minutes would round. */
const toNewDuration = (minutes: string, initial: string | null) => {
  return minutes === toMinutesText(initial) ? initial : toDuration(parseNumberText(minutes))
}

/** The members the user changed. A list is sent whole, as the API replaces it. */
const toPatch = (recipe: Recipe, initial: RecipeDraft, draft: RecipeDraft): RecipePatch => {
  const isChanged = (member: keyof RecipeDraft) => {
    return !isSame(draft[member], initial[member])
  }

  const initialDurations = new Map(initial.steps.map(({ key }, index) => {
    return [key, recipe.steps[index]?.duration ?? null]
  }))

  return {
    ...(isChanged('title') && { title: draft.title.trim() }),
    ...(isChanged('description') && { description: draft.description.trim() }),
    ...(isChanged('dishTypeCode') && { dishTypeCode: draft.dishTypeCode }),
    ...(isChanged('difficulty') && { difficulty: Number(draft.difficulty) }),
    ...(isChanged('servings') && { servings: Number(draft.servings) }),
    ...(isChanged('prepMinutes') && { prepDuration: toNewDuration(draft.prepMinutes, recipe.prepDuration) }),
    ...(isChanged('cookMinutes') && { cookDuration: toNewDuration(draft.cookMinutes, recipe.cookDuration) }),
    ...(isChanged('hasPhoto') && { photoId: null }),
    ...(isChanged('ingredients') && {
      ingredients: draft.ingredients.map(({ ingredient, quantity, unitCode }) => {
        return { ingredientId: ingredient.id, quantity: parseNumberText(quantity) ?? 0, unitCode }
      }),
    }),
    ...(isChanged('steps') && {
      steps: draft.steps.map(({ instruction, key, minutes }) => {
        return { duration: toNewDuration(minutes, initialDurations.get(key) ?? null), instruction: instruction.trim() }
      }),
    }),
  }
}

const toStepLine = ({ duration, instruction }: Recipe['steps'][number]): StepLine => {
  return { instruction, key: crypto.randomUUID(), minutes: toMinutesText(duration) }
}

export { invalidMembersOf, isMinutesText, isQuantityText, toDraft, toPatch }
export type { IngredientLine, RecipeDraft, StepLine }
