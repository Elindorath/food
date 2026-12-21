import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { AisleKindsController } from './aisle-kinds.controller.ts'
import { AisleKindsRepository } from './aisle-kinds.repository.ts'
import { AisleKindsService } from './aisle-kinds.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [AisleKindsController],
  providers: [AisleKindsRepository, AisleKindsService, PageCursors],
})
export class AisleKindsModule {}
