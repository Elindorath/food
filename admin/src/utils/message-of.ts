import { ResponseError } from '@/api/gen/.kubb/client'

const HTTP_NOT_FOUND = 404
const HTTP_PRECONDITION_FAILED = 412
const HTTP_TOO_MANY_REQUESTS = 429

const CODE_MESSAGES: ReadonlyMap<string, string> = new Map([
  ['account-required', 'Un invité ne peut pas être déconnecté : il perdrait ses données.'],
  ['administrator-required', 'Votre compte n’est pas administrateur.'],
  ['authentication-required', 'Votre session est terminée. Reconnectez-vous.'],
  ['ingredient-in-use', 'Une recette, un stock ou une liste de courses utilise cet ingrédient. Une recette supprimée compte aussi.'],
  ['ingredient-name-taken', 'Un autre ingrédient porte déjà ce nom.'],
  ['own-account', 'Votre propre compte se supprime dans l’application.'],
  ['passkey-rejected', 'Cette passkey n’est pas reconnue.'],
])

const STATUS_MESSAGES: ReadonlyMap<number, string> = new Map([
  [HTTP_NOT_FOUND, 'Cet élément n’existe plus.'],
  [HTTP_PRECONDITION_FAILED, 'Quelqu’un d’autre a modifié cette fiche entre-temps. Rechargez-la avant de recommencer.'],
  [HTTP_TOO_MANY_REQUESTS, 'Trop de demandes. Réessayez dans une minute.'],
])

/** What to tell the user of a failure. */
export const messageOf = (error: Error) => {
  // The browser does not say whether the user cancelled or had no passkey to give.
  if (error.name === 'NotAllowedError') {
    return 'Aucune passkey n’a été donnée. Réessayez, ou vérifiez que ce navigateur a accès à celle de votre compte.'
  }

  if (!ResponseError.is(error)) {
    return 'L’API ne répond pas. Vérifiez votre connexion, puis réessayez.'
  }

  const members = invalidMembersOf(error.data)

  if (members.length > 0) {
    return `Valeur refusée : ${members.join(', ')}.`
  }

  const refusal = CODE_MESSAGES.get(textOf(error.data, 'code')) ?? STATUS_MESSAGES.get(error.status)

  return refusal ?? 'L’API a refusé la demande. Réessayez.'
}

/** Where the API refused the values of a form: `kcal`, `steps/2/instruction`. */
const invalidMembersOf = (body: unknown) => {
  const errors = memberOf(body, 'errors')

  if (!Array.isArray(errors)) {
    return []
  }

  return errors.map((problem: unknown) => {
    return textOf(problem, 'pointer').replace(/^\//u, '')
  })
}

/** A member of a value whose shape is not known. */
const memberOf = (value: unknown, member: string): unknown => {
  return (typeof value === 'object' && value !== null) ? Reflect.get(value, member) : undefined
}

const textOf = (value: unknown, member: string) => {
  const text = memberOf(value, member)

  return typeof text === 'string' ? text : ''
}
