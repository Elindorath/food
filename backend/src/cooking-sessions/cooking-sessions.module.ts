import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { CookingSessionsController } from './cooking-sessions.controller.ts'
import { CookingSessionsRepository } from './cooking-sessions.repository.ts'
import { CookingSessionsService } from './cooking-sessions.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [CookingSessionsController],
  providers: [CookingSessionsRepository, CookingSessionsService],
})
export class CookingSessionsModule {}
