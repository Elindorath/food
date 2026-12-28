import type { MailConfig } from '../config/mail-config.ts'

const TIMEOUT_IN_MS = 10_000

// A name, then an address between `<` and `>`.
const SENDER_PARTS = 2

type Message = { from: string; subject: string; text: string; to: string; }

// `Food <food@example.com>`, or the address alone. The API takes them apart.
const parseSender = (from: string) => {
  const [name = '', address] = from.split('<', SENDER_PARTS)

  return address === undefined ? { address: name.trim() } : { name: name.replaceAll('"', '').trim(), address: address.replace('>', '').trim() }
}

/** Sends an email through the HTTPS API of Cloudflare Email Service, where the SMTP ports are closed. */
const sendWithCloudflare = async ({ accountId, apiToken }: NonNullable<MailConfig['cloudflare']>, { from, ...message }: Message) => {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/email/sending/send`, {
    body: JSON.stringify({ ...message, from: parseSender(from) }),
    headers: [['Authorization', `Bearer ${apiToken}`], ['Content-Type', 'application/json']],
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_IN_MS),
  })

  if (!response.ok) {
    // Cloudflare says why with a code, such as a recipient the free plan does not allow.
    throw new Error(`Cloudflare refused the email: ${response.status} ${await response.text()}`)
  }
}

export { sendWithCloudflare }
