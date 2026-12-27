import { Module } from '@nestjs/common'

import { AuthModule } from '../auth/auth.module.ts'

import { MeController } from './me.controller.ts'

@Module({
  imports: [AuthModule],
  controllers: [MeController],
})
export class UsersModule {}
