import { queryOptions, useQuery } from '@tanstack/react-query'

import { getAdminSummary } from './api/gen/clients/getAdminSummary'
import { isStatus } from './api/is-status'
import { keys } from './api/keys'
import { Layout } from './components/layout'
import { Refusal } from './refusal'
import { Section } from './section'
import { useSession } from './session/session'
import { SignInPage } from './session/sign-in-page'

const HTTP_UNAUTHORIZED = 401

/** The administration, once the API recognizes an administrator. */
const App = () => {
  const session = useSession()
  const query = useQuery(summaryQueryOptions(session !== undefined))

  if (query.error !== null) {
    return isStatus(query.error, HTTP_UNAUTHORIZED)
      ? <SignInPage />
      : (
          <Refusal
            error={query.error}
            onRetry={
              () => {
                void query.refetch()
              }
            }
          />
        )
  }

  if (query.data === undefined) {
    return (
      <p className="gate hint">
        {'Chargement…'}
      </p>
    )
  }

  return (
    <Layout>
      <Section summary={query.data} />
    </Layout>
  )
}

// Whose session it is does not matter, only whether there is one: its tokens change every few minutes.
const summaryQueryOptions = (isSignedIn: boolean) => {
  return queryOptions({
    queryKey: [...keys.summary, isSignedIn],
    queryFn: async ({ signal }) => {
      return getAdminSummary({ signal }).unwrap()
    },
  })
}

export { App }
