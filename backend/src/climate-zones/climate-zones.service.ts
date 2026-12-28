import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import { PageCursors } from '../common/api/page-cursors.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'

import { ClimateZonesRepository } from './climate-zones.repository.ts'

import type { ClimateZonePage } from './climate-zone-schema.ts'

const positionSchema = z.object({ lastCode: z.string() })

@Injectable()
class ClimateZonesService {

  public constructor(
    private readonly climateZonesRepository: ClimateZonesRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async list({ cursor, limit }: z.output<typeof paginationSchema>): Promise<ClimateZonePage> {
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.climateZonesRepository.findPage({ afterCode: position?.lastCode, limit: limit + 1 })

    return this.pageCursors.page(rows, limit, (row) => {
      return { lastCode: row.code }
    })
  }

}

export { ClimateZonesService }
