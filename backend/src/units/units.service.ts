import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import { PageCursors } from '../common/api/page-cursors.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'

import { UnitsRepository } from './units.repository.ts'

import type { UnitPage } from './unit-schema.ts'

const positionSchema = z.object({ lastCode: z.string() })

@Injectable()
class UnitsService {

  public constructor(
    private readonly unitsRepository: UnitsRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async list({ cursor, limit }: z.output<typeof paginationSchema>): Promise<UnitPage> {
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.unitsRepository.findPage({ afterCode: position?.lastCode, limit: limit + 1 })
    const units = rows.map((row) => {
      return { ...row, toBase: row.toBase?.toNumber() ?? null }
    })

    return this.pageCursors.page(units, limit, (unit) => {
      return { lastCode: unit.code }
    })
  }

}

export { UnitsService }
