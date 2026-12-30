import { isStatus } from './api/is-status'
import { Notice } from './components/notice'
import { useSignOut } from './session/use-sign-out'
import { messageOf } from './utils/message-of'

const HTTP_FORBIDDEN = 403

type RefusalProperties = { readonly error: Error; readonly onRetry: () => void; }

/** What stands for the administration when the API does not open it. */
const Refusal = ({ error, onRetry }: RefusalProperties) => {
  const signOut = useSignOut()
  const isForbidden = isStatus(error, HTTP_FORBIDDEN)

  return (
    <main className="gate">
      <h1>
        {'Administration'}
      </h1>
      <Notice tone="error">
        {messageOf(error)}
      </Notice>
      {
        isForbidden && (
          <p>
            {'Les administrateurs sont désignés par leur adresse e-mail, dans le réglage ADMIN_EMAILS de l’API.'}
          </p>
        )
      }
      <button
        className="button primary"
        onClick={
          () => {
            if (isForbidden) {
              signOut.mutate()
            } else {
              onRetry()
            }
          }
        }
        type="button"
      >
        {isForbidden ? 'Changer de compte' : 'Réessayer'}
      </button>
    </main>
  )
}

export { Refusal }
