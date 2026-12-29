import { msg } from '@lingui/core/macro'

import { ResponseError } from '@/services/api/gen/.kubb/client'
import { PasskeyError } from '@/services/passkeys/passkey-error'

import type { I18n, MessageDescriptor } from '@lingui/core'

import type { PasskeyFailure } from '@/services/passkeys/passkey-error'

const HTTP_CONFLICT = 409
const HTTP_FORBIDDEN = 403
const HTTP_TOO_MANY_REQUESTS = 429
const HTTP_UNPROCESSABLE = 422

const PASSKEY_MESSAGES: { [reason in Exclude<PasskeyFailure, 'cancelled'>]: MessageDescriptor } = {
  duplicate: msg`Cet appareil a déjà une passkey pour ce compte : connectez-vous avec elle.`,
  failed: msg`L’appareil n’a pas pu utiliser de passkey. Réessayez.`,
  refused: msg`La passkey n’a pas été confirmée. Réessayez. Si votre appareil ne vous demande rien, ouvrez cette page dans son navigateur, comme Safari ou Chrome.`,
  unsupported: msg`Cet appareil ne permet pas d’utiliser une passkey.`,
}

/** What to tell the user about a sign-in that failed; nothing when they cancelled it. */
export const formatAuthError = (i18n: I18n, error: Error | null) => {
  if (error === null) {
    return undefined
  }

  if (error instanceof PasskeyError) {
    return error.reason === 'cancelled' ? undefined : passkeyMessageOf(i18n, error.reason, error.code)
  }

  return i18n._(ResponseError.is(error) ? refusalOf(error) : msg`Connexion impossible. Vérifiez votre réseau et réessayez.`)
}

const hasCode = (body: unknown, code: string) => {
  return typeof body === 'object' && body !== null && 'code' in body && body.code === code
}

/** The message of a failure, with the name the device gives to one that is not expected. */
const passkeyMessageOf = (i18n: I18n, reason: keyof typeof PASSKEY_MESSAGES, code?: string) => {
  const message = i18n._(PASSKEY_MESSAGES[reason])
  const isUnexpected = reason === 'failed' && code !== undefined

  return isUnexpected ? `${message} (${code})` : message
}

const refusalOf = ({ data: body, status }: Pick<ResponseError, 'data' | 'status'>) => {
  switch (status) {
    case HTTP_CONFLICT: {
      return msg`Cette adresse a déjà un compte. Connectez-vous avec sa passkey, ou récupérez-le.`
    }

    case HTTP_FORBIDDEN: {
      return hasCode(body, 'email-code-rejected')
        ? msg`Code incorrect ou expiré. Vérifiez-le, ou demandez-en un nouveau.`
        : msg`Cette passkey n’a pas été acceptée. Recommencez, ou récupérez votre compte.`
    }

    case HTTP_TOO_MANY_REQUESTS: {
      // Without this code, too many requests came from the network of the user.
      return hasCode(body, 'too-many-email-codes')
        ? msg`Trop de codes demandés pour cette adresse. Réessayez dans une heure.`
        : msg`Trop d’essais depuis votre réseau. Réessayez dans une minute.`
    }

    case HTTP_UNPROCESSABLE: {
      return msg`Cette adresse e-mail n’est pas valide.`
    }

    default: {
      return msg`Connexion impossible pour le moment. Réessayez dans un instant.`
    }
  }
}
