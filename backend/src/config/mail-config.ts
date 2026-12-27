import * as z from 'zod'

import { readEnvironment } from './environment.ts'

export type MailConfig = ReturnType<typeof getMailConfig>

export const getMailConfig = (environment: string) => {
  const isDevelopment = environment === 'development'
  const variables = readEnvironment({
    MAIL_FROM: isDevelopment ? z.string().default('Food <food@localhost>') : z.string(),
    // cspell:words smtps
    // `smtps://user:password@host`. Optional in development only, where the emails are then written to the logs.
    SMTP_URL: isDevelopment ? z.url().optional() : z.url(),
  })

  return {
    from: variables.MAIL_FROM,
    smtpUrl: variables.SMTP_URL,
  }
}
