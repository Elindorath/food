import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { StorageLocationKindsService } from './storage-location-kinds.service.ts'
import { storageLocationKindPageSchema } from './storage-location-kind-schema.ts'

import type * as z from 'zod'

const RESOURCE = 'storage-location-kinds'

@Controller(RESOURCE)
@ApiTags(RESOURCE)
class StorageLocationKindsController {

  public constructor(private readonly storageLocationKindsService: StorageLocationKindsService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'listStorageLocationKinds', summary: 'List the storage location kinds, in the order of the stock' })
  @ApiResponse({ standardSchema: storageLocationKindPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: storageLocationKindPageSchema })
  public async list(@Query({ schema: paginationSchema }) pagination: z.output<typeof paginationSchema>) {
    return this.storageLocationKindsService.list(pagination)
  }

}

export { StorageLocationKindsController }
