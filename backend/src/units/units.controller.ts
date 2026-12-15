import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { UnitsService } from './units.service.ts'
import { unitPageSchema } from './unit-schema.ts'

import type * as z from 'zod'

@Controller('units')
@ApiTags('units')
class UnitsController {

  public constructor(private readonly unitsService: UnitsService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'listUnits', summary: 'List the units, by code' })
  @ApiResponse({ standardSchema: unitPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: unitPageSchema })
  public async list(@Query({ schema: paginationSchema }) pagination: z.output<typeof paginationSchema>) {
    return this.unitsService.list(pagination)
  }

}

export { UnitsController }
