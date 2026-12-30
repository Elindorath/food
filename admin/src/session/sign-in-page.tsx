import { useMutation } from '@tanstack/react-query'

import { Notice } from '@/components/notice'
import { messageOf } from '@/utils/message-of'

import { signIn } from './passkey'

const SignInPage = () => {
  const { error, isPending, mutate } = useMutation({ mutationFn: signIn })

  return (
    <main className="gate">
      <h1>
        {'Administration'}
      </h1>
      <p>
        {'Connectez-vous avec la passkey de votre compte dans l’application.'}
      </p>
      {
        error !== null && (
          <Notice tone="error">
            {messageOf(error)}
          </Notice>
        )
      }
      <button
        className="button primary"
        disabled={isPending}
        onClick={
          () => {
            mutate()
          }
        }
        type="button"
      >
        {isPending ? 'Connexion…' : 'Se connecter avec une passkey'}
      </button>
      <p className="hint">
        {'Pas encore de compte ? Il se crée dans l’application, depuis le profil.'}
      </p>
    </main>
  )
}

export { SignInPage }
