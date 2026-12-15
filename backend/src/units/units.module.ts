import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { UnitsController } from './units.controller.ts'
import { UnitsRepository } from './units.repository.ts'
import { UnitsService } from './units.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [UnitsController],
  providers: [PageCursors, UnitsRepository, UnitsService],
})
export class UnitsModule {}
