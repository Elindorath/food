import { Body, Controller, Get, HttpStatus, Put, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { authenticationProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { SearchPreferencesService } from './search-preferences.service.ts'
import { searchPreferencesSchema, searchPreferencesWriteSchema } from './search-preferences-schema.ts'

import type { SearchPreferencesWrite } from './search-preferences-schema.ts'

@Controller('me/search-preferences')
@ApiTags('users')
class SearchPreferencesController {

  public constructor(private readonly searchPreferencesService: SearchPreferencesService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'getSearchPreferences', summary: 'The climate zone and the season filter the recipe searches of the caller start from' })
  @ApiResponse({ standardSchema: searchPreferencesSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @SerializeOptions({ schema: searchPreferencesSchema })
  public async get(@currentPrincipal() principal: SessionPrincipal) {
    return this.searchPreferencesService.get(principal)
  }

  @Put()
  @ApiOperation({
    operationId: 'setSearchPreferences',
    summary: 'Replace the search preferences of the caller. A change older than the stored one is ignored; returns the preferences as they are now',
  })
  @ApiResponse({ description: 'The preferences as they are now', standardSchema: searchPreferencesSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: authenticationProblemSchema, status: HttpStatus.UNAUTHORIZED })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: searchPreferencesSchema })
  public async set(@currentPrincipal() principal: SessionPrincipal, @Body({ schema: searchPreferencesWriteSchema }) write: SearchPreferencesWrite) {
    return this.searchPreferencesService.set(principal, write)
  }

}

export { SearchPreferencesController }
