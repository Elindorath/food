import { ErrorState } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

import { HomeSections } from './home-sections'
import { HomeSkeleton } from './home-skeleton'
import { HomeWelcome } from './home-welcome'

import type { HomeSectionsProps } from './home-sections'

type HomeContentProps = HomeSectionsProps & {

  /** No section could be loaded. */
  readonly hasError?: boolean;

  /** Welcome panels instead of the sections. */
  readonly isFirstLaunch?: boolean;
  readonly isLoading?: boolean;
  readonly onAddRecipe?: () => void;
  readonly onOpenInventory?: () => void;
  readonly onRetry?: () => void;
}

/** The skeleton while loading, the error, the welcome panels on a first launch, the sections otherwise. */
const HomeContent = ({ hasError = false, isFirstLaunch = false, isLoading = false, onAddRecipe, onOpenInventory, onRetry, ...sections }: HomeContentProps) => {
  const { t } = useLingui()

  if (isLoading) {
    return <HomeSkeleton />
  }

  if (hasError) {
    return (
      <ErrorState
        message={t`Vérifiez votre connexion, puis réessayez.`}
        onRetry={onRetry}
        title={t`Impossible de charger l’accueil`}
      />
    )
  }

  if (isFirstLaunch) {
    return <HomeWelcome onAddRecipe={onAddRecipe} onOpenInventory={onOpenInventory} onOpenPlanning={sections.onOpenPlanning} />
  }

  return <HomeSections {...sections} />
}

export { HomeContent }
