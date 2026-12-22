import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { StorageLocationKindsController } from './storage-location-kinds.controller.ts'
import { StorageLocationKindsRepository } from './storage-location-kinds.repository.ts'
import { StorageLocationKindsService } from './storage-location-kinds.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [StorageLocationKindsController],
  providers: [PageCursors, StorageLocationKindsRepository, StorageLocationKindsService],
})
export class StorageLocationKindsModule {}
