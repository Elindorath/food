import { EmptyState, ErrorState } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

import { useSignInPrompt } from '@/session/use-sign-in-prompt'

type LoadErrorProps = {
  readonly title: string;

  /** By default, asks to check the connection. */
  readonly message?: string;
  readonly onRetry?: () => void;
}

/** Data that could not be loaded: the error, or the invitation to sign in when the API asks for it. */
const LoadError = ({ message, onRetry, title }: LoadErrorProps) => {
  const { t } = useLingui()
  const signInPrompt = useSignInPrompt()

  return signInPrompt === undefined
    ? <ErrorState message={message ?? t`Vérifiez votre connexion, puis réessayez.`} onRetry={onRetry} title={title} />
    : <EmptyState {...signInPrompt} />
}

export { LoadError }
export type { LoadErrorProps }
