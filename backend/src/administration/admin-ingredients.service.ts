import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { formatInstant } from '../common/zod/instant-schema.ts'
import { isAlreadyApplied } from '../concurrency/merge-patch.ts'
import type { Json } from '../concurrency/merge-patch.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { AdminIngredientsRepository } from './admin-ingredients.repository.ts'
import { INGREDIENT_DIETS } from './admin-ingredient-schema.ts'

import type BigNumber from 'bignumber.js'
import type { AsyncReturnType } from 'type-fest'

import type { AdminIngredient, AdminIngredientPage, AdminIngredientPatch, AdminIngredientQuery } from './admin-ingredient-schema.ts'

type AllergenRow = AsyncReturnType<AdminIngredientsRepository['findAllergens']>[number]
type IngredientRow = NonNullable<AsyncReturnType<AdminIngredientsRepository['findById']>>

const ALLERGEN_CODES = ['GLUTEN', 'LACTOSE'] as const

const toAdminIngredient = (row: IngredientRow, allergens: AllergenRow[], unitCodes: string[]): AdminIngredient => {
  const presenceOf = (code: string) => {
    const allergen = allergens.find((line) => {
      return line.code === code
    })

    if (allergen === undefined) {
      return 'ABSENT'
    }

    return allergen.isCertain ? 'PRESENT' : 'UNKNOWN'
  }

  return {
    id: row.id,
    name: row.name,
    sourceFoodId: row.sourceFoodId,
    allergens: { GLUTEN: presenceOf('GLUTEN'), LACTOSE: presenceOf('LACTOSE') },
    carbs: row.carbs?.toNumber() ?? null,
    curatedAt: row.curatedAt === null ? null : formatInstant(row.curatedAt),
    defaultAisleCode: row.defaultAisleCode,
    defaultUnitCode: row.defaultUnitCode,
    diet: INGREDIENT_DIETS[row.dietRank ?? INGREDIENT_DIETS.length] ?? null,
    fat: row.fat?.toNumber() ?? null,
    fiber: row.fiber?.toNumber() ?? null,
    kcal: row.kcal?.toNumber() ?? null,
    kind: row.kind,
    protein: row.protein?.toNumber() ?? null,
    unitCodes,
  }
}

// The members of `members` that are set.
const withoutUndefined = (members: { [name: string]: Json | undefined; }) => {
  return Object.fromEntries(Object.entries(members).filter((member): member is [string, Json] => {
    return member[1] !== undefined
  }))
}

// `null`, unknown, and `undefined`, not set, stay as they are.
const toNumber = (value: BigNumber | null | undefined) => {
  return (value === null || value === undefined) ? value : value.toNumber()
}

// The members `patch` sets, as `toAdminIngredient` gives them, for `isAlreadyApplied`.
const toMembers = ({ allergens, carbs, fat, fiber, kcal, protein, ...members }: AdminIngredientPatch) => {
  return withoutUndefined({
    ...members,
    allergens: allergens === undefined ? undefined : withoutUndefined(allergens),
    carbs: toNumber(carbs),
    fat: toNumber(fat),
    fiber: toNumber(fiber),
    kcal: toNumber(kcal),
    protein: toNumber(protein),
  })
}

// The values the patch gives to the row; undefined for those it keeps.
const toChanges = (patch: AdminIngredientPatch) => {
  const { diet } = patch

  return {
    name: patch.name,
    carbs: patch.carbs,
    defaultAisleCode: patch.defaultAisleCode,
    defaultUnitCode: patch.defaultUnitCode,
    dietRank: (diet === null || diet === undefined) ? diet : INGREDIENT_DIETS.indexOf(diet),
    fat: patch.fat,
    fiber: patch.fiber,
    kcal: patch.kcal,
    kind: patch.kind,
    protein: patch.protein,
  }
}

const preconditionFailed = () => {
  return new HttpException('Precondition Failed', HttpStatus.PRECONDITION_FAILED)
}

@Injectable()
class AdminIngredientsService {

  public constructor(
    private readonly adminIngredientsRepository: AdminIngredientsRepository,
    private readonly pageCursors: PageCursors,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  // Writes `patch` over the ingredient read at `version`.
  private async applyPatch(ingredient: AdminIngredient, version: number, patch: AdminIngredientPatch) {
    await this.rejectInvalid(ingredient, patch)

    // Another write since the ingredient was read.
    if (!await this.adminIngredientsRepository.updateRoot(ingredient.id, version, toChanges(patch))) {
      throw preconditionFailed()
    }

    for (const code of ALLERGEN_CODES) {
      const presence = patch.allergens?.[code]

      if (presence !== undefined) {
        // eslint-disable-next-line no-await-in-loop -- One connection runs the statements of a transaction one by one.
        await this.adminIngredientsRepository.setAllergen(ingredient.id, code, presence)
      }
    }
  }

  private async findDocument(id: string) {
    const row = await this.adminIngredientsRepository.findById(id)

    if (row === undefined) {
      throw new NotFoundException()
    }

    const [ingredient] = await this.withComponents([row])

    if (ingredient === undefined) {
      throw new NotFoundException()
    }

    return { ingredient, version: row.version }
  }

  private async rejectInvalid(current: AdminIngredient, { name, defaultAisleCode, defaultUnitCode }: AdminIngredientPatch) {
    const isKnownAisle = defaultAisleCode === undefined || defaultAisleCode === current.defaultAisleCode
      || await this.adminIngredientsRepository.isUsableAisle(defaultAisleCode)
    const isKnownUnit = defaultUnitCode === undefined || defaultUnitCode === current.defaultUnitCode || current.unitCodes.includes(defaultUnitCode)
    const errors = [
      ...(isKnownAisle ? [] : [{ detail: 'Unknown aisle', pointer: '/defaultAisleCode' }]),
      ...(isKnownUnit ? [] : [{ detail: 'Not a unit of the ingredient', pointer: '/defaultUnitCode' }]),
    ]

    if (errors.length > 0) {
      throw new ProblemException('validation-failed', { errors })
    }

    if (name !== undefined && name !== current.name && await this.adminIngredientsRepository.isNameTaken(name, current.id)) {
      throw new ProblemException('ingredient-name-taken')
    }
  }

  private async withComponents(rows: IngredientRow[]) {
    const ids = rows.map(({ id }) => {
      return id
    })
    const allergens = Map.groupBy(await this.adminIngredientsRepository.findAllergens(ids), ({ ingredientId }) => {
      return ingredientId
    })
    const units = Map.groupBy(await this.adminIngredientsRepository.findUnits(ids), ({ ingredientId }) => {
      return ingredientId
    })

    return rows.map((row) => {
      const unitCodes = (units.get(row.id) ?? []).map(({ unitCode }) => {
        return unitCode
      })

      return toAdminIngredient(row, allergens.get(row.id) ?? [], unitCodes)
    })
  }

  // Refused while a recipe, a stock or a shopping list has the ingredient.
  public async delete(principal: SessionPrincipal, id: string) {
    await this.transactions.write(principal, async () => {
      if (!await this.adminIngredientsRepository.lock(id)) {
        throw new NotFoundException()
      }

      if (await this.adminIngredientsRepository.isUsed(id)) {
        throw new ProblemException('ingredient-in-use')
      }

      await this.adminIngredientsRepository.delete(id)
    })
  }

  public async find(id: string) {
    return this.transactions.read(async () => {
      return this.findDocument(id)
    })
  }

  public async search({ aisleCode, cursor, kind, limit, q = '', toReview }: AdminIngredientQuery): Promise<AdminIngredientPage> {
    const filters = { aisleCode, kind, toReview }
    // A cursor written for another search is refused.
    const search = JSON.stringify({ ...filters, q })
    const positionSchema = z.object({ id: z.uuid(), name: z.string(), isPrefix: z.boolean(), search: z.literal(search) })
    const position = this.pageCursors.read(cursor, positionSchema)

    return this.transactions.read(async () => {
      const rows = await this.adminIngredientsRepository.search(q, filters, { after: position, limit: limit + 1 })
      const { items, nextCursor } = this.pageCursors.page(rows, limit, ({ id, name, isPrefix }) => {
        return { id, name, isPrefix, search }
      })

      return { items: await this.withComponents(items), nextCursor }
    })
  }

  /*
   * Applies `patch` if the ingredient is still at one of `versions`, and marks it curated: the imports then keep it.
   * A patch that changes nothing returns the ingredient as it is, whatever its version, as for a recipe.
   */
  public async update(principal: SessionPrincipal, { id, patch, versions }: { id: string; patch: AdminIngredientPatch; versions: number[]; }) {
    return this.transactions.write(principal, async () => {
      const { ingredient, version } = await this.findDocument(id)

      if (isAlreadyApplied(ingredient, toMembers(patch))) {
        return { ingredient, version }
      }

      if (!versions.includes(version)) {
        throw preconditionFailed()
      }

      await this.applyPatch(ingredient, version, patch)

      return this.findDocument(id)
    })
  }

}

export { AdminIngredientsService }
