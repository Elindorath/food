import * as z from 'zod'

import { readEnvironment } from './environment.ts'

export type MailConfig = ReturnType<typeof getMailConfig>

export const getMailConfig = (environment: string) => {
  const isDevelopment = environment === 'development'
  const variables = readEnvironment({
    // The API of Cloudflare Email Service, for a host whose SMTP ports are closed.
    CLOUDFLARE_EMAIL_ACCOUNT_ID: z.string().optional(),
    CLOUDFLARE_EMAIL_API_TOKEN: z.string().optional(),
    MAIL_FROM: isDevelopment ? z.string().default('Food <food@localhost>') : z.string(),
    // cspell:words smtps
    // `smtps://user:password@host`.
    SMTP_URL: z.url().optional(),
  })
  const cloudflare = getCloudflareConfig(variables.CLOUDFLARE_EMAIL_ACCOUNT_ID, variables.CLOUDFLARE_EMAIL_API_TOKEN)

  if (cloudflare !== undefined && variables.SMTP_URL !== undefined) {
    throw new Error('SMTP_URL and CLOUDFLARE_EMAIL_ACCOUNT_ID exclude each other')
  }

  // In development only, the emails are then written to the logs.
  if (!isDevelopment && cloudflare === undefined && variables.SMTP_URL === undefined) {
    throw new Error('SMTP_URL, or CLOUDFLARE_EMAIL_ACCOUNT_ID and CLOUDFLARE_EMAIL_API_TOKEN, is required')
  }

  return {
    cloudflare,
    from: variables.MAIL_FROM,
    smtpUrl: variables.SMTP_URL,
  }
}

const getCloudflareConfig = (accountId: string | undefined, apiToken: string | undefined) => {
  if (accountId === undefined && apiToken === undefined) {
    return undefined
  }

  if (accountId === undefined || apiToken === undefined) {
    throw new Error('CLOUDFLARE_EMAIL_ACCOUNT_ID and CLOUDFLARE_EMAIL_API_TOKEN go together')
  }

  return { accountId, apiToken }
}
