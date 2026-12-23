import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { authenticationProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { RecentSearchesService } from './recent-searches.service.ts'
import { recentSearchesSchema, recentSearchParametersSchema, recentSearchWriteSchema } from './recent-search-schema.ts'

import type { RecentSearchParameters, RecentSearchWrite } from './recent-search-schema.ts'

const RECENT_SEARCHES_PATH = 'recent-searches'

@Controller('me')
@ApiTags('recipes')
class RecentSearchesController {

  public constructor(private readonly recentSearchesService: RecentSearchesService) {
    // Dependencies are parameter properties.
  }

  @Post(RECENT_SEARCHES_PATH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'addRecentSearch',
    summary: 'Put a text first in the recent searches of the caller, without its earlier occurrence; returns them as they are now',
  })
  @ApiResponse({ description: 'The recent searches as they are now', standardSchema: recentSearchesSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recentSearchesSchema })
  public async add(@currentPrincipal() principal: SessionPrincipal, @Body({ schema: recentSearchWriteSchema }) { query }: RecentSearchWrite) {
    return this.recentSearchesService.add(principal, query)
  }

  @Get(RECENT_SEARCHES_PATH)
  @ApiOperation({ operationId: 'listRecentSearches', summary: 'The recent searches of the caller, most recent first' })
  @ApiResponse({ standardSchema: recentSearchesSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @SerializeOptions({ schema: recentSearchesSchema })
  public async list(@currentPrincipal() principal: SessionPrincipal) {
    return this.recentSearchesService.list(principal)
  }

  @Delete(`${RECENT_SEARCHES_PATH}/:query`)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'removeRecentSearch', summary: 'Remove a text from the recent searches of the caller, if it is there' })
  @ApiResponse({ description: 'Removed, or absent', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async remove(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: recentSearchParametersSchema }) { query }: RecentSearchParameters) {
    await this.recentSearchesService.remove(principal, query)
  }

}

export { RecentSearchesController }
