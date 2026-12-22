import { createHash } from 'node:crypto'

import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { IngredientsRepository } from './ingredients.repository.ts'

import type { CreateIngredient, Ingredient, IngredientPage, IngredientQuery } from './ingredient-schema.ts'

// Identifies a set of ids in a cursor, whatever their order and repeats; empty without ids.
const digestOf = (ids: string[] | undefined) => {
  if (ids === undefined) {
    return ''
  }

  const sortedIds = [...new Set(ids)].toSorted((left, right) => {
    return left.localeCompare(right, 'en')
  })

  return createHash('sha256').update(sortedIds.join(','))
    .digest('base64url')
}

const toIngredient = ({ id, name, defaultAisleCode, defaultUnitCode, unitCodes }: Ingredient): Ingredient => {
  return { id, name, defaultAisleCode, defaultUnitCode, unitCodes }
}

@Injectable()
class IngredientsService {

  public constructor(
    private readonly ingredientsRepository: IngredientsRepository,
    private readonly pageCursors: PageCursors,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  // The ingredient that took the same id or name while this one was inserted.
  private async concurrentOf(principal: SessionPrincipal, { id, name }: CreateIngredient) {
    if (id !== undefined && await this.ingredientsRepository.findById(id) !== undefined) {
      return this.replayOf(principal, id)
    }

    const named = await this.findNamed(name)

    if (named === undefined) {
      throw new Error(`No ingredient holds the id or the name that prevented inserting « ${name} ».`)
    }

    return named
  }

  // The ingredient the input names, by its id or by its name, when it already exists.
  private async existingOf(principal: SessionPrincipal, input: CreateIngredient) {
    const { id, name } = input
    const isReplay = id !== undefined && await this.ingredientsRepository.findById(id) !== undefined

    return isReplay ? this.replayOf(principal, id) : this.findNamed(name)
  }

  // The ingredient named `name`, case and accents ignored.
  private async findNamed(name: string) {
    const id = await this.ingredientsRepository.findIdByName(name)
    const row = id === undefined ? undefined : await this.ingredientsRepository.findById(id)

    return row === undefined ? undefined : toIngredient(row)
  }

  // The ingredient as it is now, sent again by its creator; an id taken by another user is a conflict.
  private async replayOf(principal: SessionPrincipal, id: string) {
    const row = await this.ingredientsRepository.findById(id)

    if (row?.createdByUserId !== principal.userId) {
      throw new ProblemException('id-conflict')
    }

    return toIngredient(row)
  }

  // The units of the measures, once the default aisle and unit are known to be usable.
  private async unitsOf(input: CreateIngredient) {
    const { isUsableAisle, unitCodes } = await this.ingredientsRepository.findUsableReferences({ aisleCode: input.defaultAisleCode, dimensions: input.measures })
    const errors = [
      ...(isUsableAisle ? [] : [{ detail: 'Unknown aisle', pointer: '/defaultAisleCode' }]),
      ...(unitCodes.includes(input.defaultUnitCode) ? [] : [{ detail: 'Not a unit of the measures', pointer: '/defaultUnitCode' }]),
    ]

    if (errors.length > 0) {
      throw new ProblemException('validation-failed', { errors })
    }

    return unitCodes
  }

  /*
   * Creates the ingredient with every unit of its measures. Returns, not created, the ingredient as it is now when its
   * creator sends its `id` again, or the ingredient that already has its name, case and accents ignored.
   */
  public async create(principal: SessionPrincipal, input: CreateIngredient): Promise<{ created: boolean; ingredient: Ingredient; }> {
    return this.transactions.write(principal, async () => {
      const existing = await this.existingOf(principal, input)

      if (existing !== undefined) {
        return { created: false, ingredient: existing }
      }

      const unitCodes = await this.unitsOf(input)
      const { name, defaultAisleCode, defaultUnitCode } = input
      const insertedId = await this.ingredientsRepository.insertIfAbsent({ createdByUserId: principal.userId, id: input.id, name, defaultAisleCode, defaultUnitCode })

      if (insertedId === undefined) {
        return { created: false, ingredient: await this.concurrentOf(principal, input) }
      }

      await this.ingredientsRepository.insertUnits(insertedId, unitCodes)

      return { created: true, ingredient: { id: insertedId, name, defaultAisleCode, defaultUnitCode, unitCodes } }
    })
  }

  public async search({ cursor, ids, limit, q = '' }: IngredientQuery): Promise<IngredientPage> {
    const idsDigest = digestOf(ids)
    // A cursor written for another search is refused.
    const positionSchema = z.object({ id: z.uuid(), name: z.string(), ids: z.literal(idsDigest), isPrefix: z.boolean(), q: z.literal(q) })
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.ingredientsRepository.search({ ids, text: q }, { after: position, limit: limit + 1 })
    const { items, nextCursor } = this.pageCursors.page(rows, limit, (row) => {
      return { id: row.id, name: row.name, ids: idsDigest, isPrefix: row.isPrefix, q }
    })
    const unitCodes = items.length === 0
      ? new Map<string, string[]>()
      : await this.ingredientsRepository.findUnitCodes(items.map(({ id }) => {
          return id
        }))

    return {
      items: items.map((row) => {
        return toIngredient({ ...row, unitCodes: unitCodes.get(row.id) ?? [] })
      }),
      nextCursor,
    }
  }

}

export { IngredientsService }
