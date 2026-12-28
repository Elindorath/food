import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { ClimateZonesService } from './climate-zones.service.ts'
import { climateZonePageSchema } from './climate-zone-schema.ts'

import type * as z from 'zod'

const RESOURCE = 'climate-zones'

@Controller(RESOURCE)
@ApiTags(RESOURCE)
class ClimateZonesController {

  public constructor(private readonly climateZonesService: ClimateZonesService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'listClimateZones', summary: 'List the climate zones whose seasons are known, by code' })
  @ApiResponse({ standardSchema: climateZonePageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: climateZonePageSchema })
  public async list(@Query({ schema: paginationSchema }) pagination: z.output<typeof paginationSchema>) {
    return this.climateZonesService.list(pagination)
  }

}

export { ClimateZonesController }
