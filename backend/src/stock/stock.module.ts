import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { StaplesController } from './staples.controller.ts'
import { StaplesRepository } from './staples.repository.ts'
import { StaplesService } from './staples.service.ts'
import { StockController } from './stock.controller.ts'
import { StockRepository } from './stock.repository.ts'
import { StockService } from './stock.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [StaplesController, StockController],
  providers: [PageCursors, StaplesRepository, StaplesService, StockRepository, StockService],
})
export class StockModule {}
