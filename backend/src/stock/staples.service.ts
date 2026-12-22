import { Injectable, NotFoundException } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { capped } from '../common/capped-instant.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'
import { Transactions } from '../database/transactions.ts'

import { StaplesRepository } from './staples.repository.ts'

import type { IngredientStaple, StaplePage } from './staple-schema.ts'

const positionSchema = z.object({ ingredientId: z.uuid(), name: z.string() })

@Injectable()
class StaplesService {

  public constructor(
    private readonly staplesRepository: StaplesRepository,
    private readonly transactions: Transactions,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async list(principal: SessionPrincipal, { cursor, limit }: z.output<typeof paginationSchema>): Promise<StaplePage> {
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.transactions.read(async () => {
      return this.staplesRepository.findStaples(principal.userId, { after: position, limit: limit + 1 })
    })

    return this.pageCursors.page(rows, limit, ({ ingredientId, name }) => {
      return { ingredientId, name }
    })
  }

  // Makes an ingredient of the catalogue a staple of the caller or not, if more recent than the stored change.
  public async setStaple(principal: SessionPrincipal, ingredientId: string, { changedAt, staple }: IngredientStaple) {
    await this.transactions.write(principal, async () => {
      if (!await this.staplesRepository.isIngredient(ingredientId)) {
        throw new NotFoundException()
      }

      await this.staplesRepository.setStaple(principal.userId, ingredientId, { changedAt: capped(changedAt), staple })
    })
  }

}

export { StaplesService }
