import type { CollectionLayoutState } from '@food/design-system'

type CollectionStatus = {
  isEmpty: boolean;
  isError: boolean;
  isLoading: boolean;
}

/** State of a collection screen: loading first, then error, then empty. */
const collectionState = ({ isEmpty, isError, isLoading }: CollectionStatus): CollectionLayoutState => {
  if (isLoading) {
    return 'loading'
  }

  if (isError) {
    return 'error'
  }

  return isEmpty ? 'empty' : 'results'
}

export { collectionState }
