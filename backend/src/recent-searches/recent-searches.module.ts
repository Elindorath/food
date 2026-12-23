import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { RecentSearchesController } from './recent-searches.controller.ts'
import { RecentSearchesRepository } from './recent-searches.repository.ts'
import { RecentSearchesService } from './recent-searches.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [RecentSearchesController],
  providers: [RecentSearchesRepository, RecentSearchesService],
})
export class RecentSearchesModule {}
