import { Injectable } from '@nestjs/common'

import { SearchSuggestionsRepository } from './search-suggestions.repository.ts'
import { SUGGESTION_LIMIT } from './search-suggestion-schema.ts'

import type { SearchSuggestions } from './search-suggestion-schema.ts'

@Injectable()
class SearchSuggestionsService {

  public constructor(private readonly searchSuggestionsRepository: SearchSuggestionsRepository) {
    // Dependencies are parameter properties.
  }

  public async suggest(text: string): Promise<SearchSuggestions> {
    const [recipes, ingredients] = await Promise.all([
      this.searchSuggestionsRepository.findRecipes(text, SUGGESTION_LIMIT),
      this.searchSuggestionsRepository.findIngredients(text, SUGGESTION_LIMIT),
    ])

    return { ingredients, recipes }
  }

}

export { SearchSuggestionsService }
