/**
 * CollectionLayout component types
 */

import type { SearchBarProps } from '../../molecules/search-bar/search-bar.types'
import type { EmptyStateProps } from '../../organisms/empty-state/empty-state.types'
import type { ErrorStateProps } from '../../organisms/error-state/error-state.types'
import type { HeaderProps } from '../../organisms/header/header.types'

import type { ReactNode } from 'react'

type CollectionLayoutProps = {

  /** The LabelsProvider's by default. */
  backLabel?: string;

  /** Bottom safe-area inset of the screen. */
  bottomInset?: number;

  /** Results, shown in the results state; usually a list that scrolls itself. */
  children?: ReactNode;
  empty?: EmptyStateProps;
  error?: ErrorStateProps;

  /** Filter row under the search bar, scrolling horizontally. */
  filters?: ReactNode;
  header?: HeaderProps;

  /** Back button before the search bar, for a collection pushed onto a stack. */
  onBack?: () => void;
  search?: SearchBarProps;

  /** Loading content shaped like the results; three card skeletons by default. */
  skeleton?: ReactNode;
  state?: CollectionLayoutState;
  testID?: string;

  /** Top safe-area inset of the screen. */
  topInset?: number;
}

type CollectionLayoutState = 'empty' | 'error' | 'loading' | 'results'

export type { CollectionLayoutProps, CollectionLayoutState }
