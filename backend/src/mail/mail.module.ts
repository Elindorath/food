import { Module } from '@nestjs/common'

import { Mailer } from './mailer.ts'

@Module({
  exports: [Mailer],
  providers: [Mailer],
})
export class MailModule {}
