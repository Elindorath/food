import { Global, Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'

import { DrizzleService } from './drizzle.service.ts'
import { Transactions } from './transactions.ts'

@Global()
@Module({
  imports: [ConfigModule],
  exports: [DrizzleService, Transactions],
  providers: [DrizzleService, Transactions],
})
export class DrizzleModule {}
