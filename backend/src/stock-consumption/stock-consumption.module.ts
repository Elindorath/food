import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { StockConsumptionController } from './stock-consumption.controller.ts'
import { StockConsumptionRepository } from './stock-consumption.repository.ts'
import { StockConsumptionService } from './stock-consumption.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [StockConsumptionController],
  providers: [StockConsumptionRepository, StockConsumptionService],
})
export class StockConsumptionModule {}
