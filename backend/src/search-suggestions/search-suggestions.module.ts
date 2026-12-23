import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { SearchSuggestionsController } from './search-suggestions.controller.ts'
import { SearchSuggestionsRepository } from './search-suggestions.repository.ts'
import { SearchSuggestionsService } from './search-suggestions.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [SearchSuggestionsController],
  providers: [SearchSuggestionsRepository, SearchSuggestionsService],
})
export class SearchSuggestionsModule {}
