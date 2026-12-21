import { ErrorState, LoadingSkeleton, ScreenLayout } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { HeaderProps } from '@food/design-system'
import type { UseQueryResult } from '@tanstack/react-query'

type PendingRecipeProps = {
  readonly failedQueries: ReadonlyArray<Pick<UseQueryResult, 'refetch'>>;
  readonly header: HeaderProps;
  readonly isNotFound: boolean;
}

/** Screen of a recipe being loaded, or of the error it failed with. */
export const PendingRecipe = ({ failedQueries, header, isNotFound }: PendingRecipeProps) => {
  const insets = useSafeAreaInsets()

  return (
    <ScreenLayout bottomInset={insets.bottom} header={header} topInset={insets.top}>
      <PendingState failedQueries={failedQueries} isNotFound={isNotFound} />
    </ScreenLayout>
  )
}

const PendingState = ({ failedQueries, isNotFound }: Omit<PendingRecipeProps, 'header'>) => {
  const { t } = useLingui()

  if (isNotFound) {
    return <ErrorState message={t`Elle a peut-être été supprimée.`} title={t`Recette introuvable`} />
  }

  if (failedQueries.length > 0) {
    return (
      <ErrorState
        message={t`Vérifiez votre connexion, puis réessayez.`}
        onRetry={
          () => {
            for (const query of failedQueries) {
              void query.refetch()
            }
          }
        }
        title={t`Impossible de charger la recette`}
      />
    )
  }

  return <LoadingSkeleton type="card" />
}
