import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { SearchPreferencesController } from './search-preferences.controller.ts'
import { SearchPreferencesRepository } from './search-preferences.repository.ts'
import { SearchPreferencesService } from './search-preferences.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [SearchPreferencesController],
  providers: [SearchPreferencesRepository, SearchPreferencesService],
})
export class SearchPreferencesModule {}
