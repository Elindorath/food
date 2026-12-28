import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createTransport } from 'nodemailer'

import type { Config } from '../config/config.ts'
import type { MailConfig } from '../config/mail-config.ts'

import { sendWithCloudflare } from './cloudflare-email.ts'

type Email = { subject: string; text: string; to: string; }

// Sends over SMTP, which every email provider offers, or through the API of Cloudflare.
@Injectable()
class Mailer {

  private readonly cloudflare: MailConfig['cloudflare']

  private readonly from: string

  private readonly logger = new Logger(Mailer.name)

  private readonly transport: ReturnType<typeof createTransport> | undefined

  public constructor(configService: ConfigService<Config, true>) {
    const smtpUrl = configService.get('mail.smtpUrl', { infer: true })

    this.cloudflare = configService.get('mail.cloudflare', { infer: true })
    this.from = configService.get('mail.from', { infer: true })
    this.transport = smtpUrl === undefined ? undefined : createTransport({ requireTLS: true, url: smtpUrl })
  }

  // Without a server, which only development accepts, the email is written to the logs.
  public async send(email: Email) {
    if (this.cloudflare !== undefined) {
      await sendWithCloudflare(this.cloudflare, { ...email, from: this.from })

      return
    }

    if (this.transport === undefined) {
      this.logger.log({ email, msg: 'email not sent: no email server' })

      return
    }

    await this.transport.sendMail({ ...email, from: this.from })
  }

}

export { Mailer }
export type { Email }
