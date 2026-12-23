import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { validationProblemSchema } from '../problems/problem.ts'

import { SearchSuggestionsService } from './search-suggestions.service.ts'
import { searchSuggestionQuerySchema, searchSuggestionsSchema } from './search-suggestion-schema.ts'

import type { SearchSuggestionQuery } from './search-suggestion-schema.ts'

@Controller('search-suggestions')
@ApiTags('recipes')
class SearchSuggestionsController {

  public constructor(private readonly searchSuggestionsService: SearchSuggestionsService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'suggestSearches', summary: 'Recipes and ingredients with a word starting with a text, to suggest while it is typed' })
  @ApiResponse({ standardSchema: searchSuggestionsSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: searchSuggestionsSchema })
  public async suggest(@Query({ schema: searchSuggestionQuerySchema }) { q }: SearchSuggestionQuery) {
    return this.searchSuggestionsService.suggest(q)
  }

}

export { SearchSuggestionsController }
