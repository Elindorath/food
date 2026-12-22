import { HomeSections } from './home-sections'
import { HomeSkeleton } from './home-skeleton'
import { HomeWelcome } from './home-welcome'

import type { HomeSectionsProps } from './home-sections'

type HomeContentProps = HomeSectionsProps & {

  /** Welcome panels instead of the sections. */
  readonly isFirstLaunch?: boolean;
  readonly isLoading?: boolean;
  readonly onAddRecipe?: () => void;
  readonly onOpenInventory?: () => void;
}

/** The skeleton while loading, the welcome panels on a first launch, the sections otherwise. */
const HomeContent = ({ isFirstLaunch = false, isLoading = false, onAddRecipe, onOpenInventory, ...sections }: HomeContentProps) => {
  if (isLoading) {
    return <HomeSkeleton />
  }

  if (isFirstLaunch) {
    return <HomeWelcome onAddRecipe={onAddRecipe} onOpenInventory={onOpenInventory} onOpenPlanning={sections.onOpenPlanning} />
  }

  return <HomeSections {...sections} />
}

export { HomeContent }
