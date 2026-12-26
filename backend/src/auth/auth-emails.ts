import type { Email } from '../mail/mailer.ts'

// cspell:disable -- French emails.
const ignoreNotice = 'Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.'

// The answer of the API is the same with or without an account: only the owner of the address learns it here.
const createExistingAccountEmail = (to: string): Email => {
  return {
    subject: 'Vous avez déjà un compte Food',
    text: `Quelqu’un a demandé à créer un compte Food avec cette adresse, qui en a déjà un. Connectez-vous avec votre passkey, ou récupérez votre compte depuis l’écran de connexion.\n\n${ignoreNotice}\n`,
    to,
  }
}

const createRecoveredAccountEmail = (to: string): Email => {
  return {
    subject: 'Votre compte Food a été récupéré',
    text: 'Une nouvelle passkey a été ajoutée à votre compte Food avec un code envoyé à cette adresse. Vos autres appareils ont été déconnectés.\n\nSi ce n’était pas vous, changez le mot de passe de votre messagerie, puis récupérez votre compte depuis l’écran de connexion et supprimez les passkeys que vous ne reconnaissez pas.\n',
    to,
  }
}

const createRecoveryCodeEmail = (to: string, code: string): Email => {
  return { subject: `${code} est votre code Food`, text: `Votre code pour récupérer votre compte Food : ${code}\n\nIl est valable 10 minutes. Ne le donnez à personne.\n\n${ignoreNotice}\n`, to }
}

const createSignUpCodeEmail = (to: string, code: string): Email => {
  return { subject: `${code} est votre code Food`, text: `Votre code pour créer votre compte Food : ${code}\n\nIl est valable 10 minutes.\n\n${ignoreNotice}\n`, to }
}

const createUnknownAccountEmail = (to: string): Email => {
  return { subject: 'Aucun compte Food avec cette adresse', text: `Quelqu’un a demandé à récupérer un compte Food avec cette adresse, qui n’en a pas.\n\n${ignoreNotice}\n`, to }
}
// cspell:enable

export { createExistingAccountEmail, createRecoveredAccountEmail, createRecoveryCodeEmail, createSignUpCodeEmail, createUnknownAccountEmail }
