import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { ClimateZonesController } from './climate-zones.controller.ts'
import { ClimateZonesRepository } from './climate-zones.repository.ts'
import { ClimateZonesService } from './climate-zones.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [ClimateZonesController],
  providers: [ClimateZonesRepository, ClimateZonesService, PageCursors],
})
export class ClimateZonesModule {}
