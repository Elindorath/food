/**
 * CollectionLayout layout - Searchable, filterable collection with loading, empty and error states
 */

import { ScrollView, View } from 'react-native'

import { IconButton } from '../../atoms/icon-button/icon-button'
import { SearchBar } from '../../molecules/search-bar/search-bar'
import { EmptyState } from '../../organisms/empty-state/empty-state'
import { ErrorState } from '../../organisms/error-state/error-state'
import { Header } from '../../organisms/header/header'
import { LoadingSkeleton } from '../../organisms/loading-skeleton/loading-skeleton'
import { useLabels } from '../../technical/labels/labels'

import { styles as stylesheet } from './collection-layout.styles'

import type { CollectionLayoutProps } from './collection-layout.types'

const SKELETON_COUNT = 3
const SKELETON_HEIGHT = 250

export const CollectionLayout = ({
  testID,
  backLabel,
  bottomInset = 0,
  children,
  empty,
  error,
  filters,
  header,
  onBack,
  search,
  skeleton,
  state = 'results',
  topInset = 0,
}: CollectionLayoutProps) => {
  const labels = useLabels()
  const styles = stylesheet.useVariants({ padded: state === 'results' || state === 'loading' })

  return (
    <View style={styles.container(topInset, bottomInset)} testID={testID}>
      {header !== undefined && <Header {...header} />}
      {
        search !== undefined && (
          <View style={styles.search}>
            {
              onBack !== undefined
              && <IconButton accessibilityLabel={backLabel ?? labels.back} icon="chevronLeft" onPress={onBack} />
            }
            <View style={styles.searchBar}>
              <SearchBar {...search} />
            </View>
          </View>
        )
      }
      {
        filters !== undefined && (
          <ScrollView
            contentContainerStyle={styles.filtersContent}
            showsHorizontalScrollIndicator={false}
            style={styles.filters}
            horizontal
          >
            {filters}
          </ScrollView>
        )
      }
      <View style={styles.body}>
        {state === 'results' && children}
        {
          state === 'loading' && (skeleton ?? Array.from({ length: SKELETON_COUNT }, (_, index) => {
            return <LoadingSkeleton height={SKELETON_HEIGHT} key={index} type="card" />
          }))
        }
        {state === 'empty' && empty !== undefined && <EmptyState size="page" {...empty} />}
        {state === 'error' && error !== undefined && <ErrorState {...error} />}
      </View>
    </View>
  )
}
