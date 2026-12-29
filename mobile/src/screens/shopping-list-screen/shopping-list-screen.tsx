import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { ShoppingItemEditor } from '@/components/shopping/shopping-item-editor'
import { ShoppingListContent } from '@/components/shopping/shopping-list-content'
import { ShoppingOfflineBanner } from '@/components/shopping/shopping-offline-banner'
import { TabErrorScreen, TabScreen } from '@/components/tab-screen'
import { useSheet } from '@/hooks/use-sheet'

import type { UnitOption } from '@/components/recipe/recipe-form'
import type { Aisle, AisleOption, ShoppingItem, StockedIngredient } from '@/components/shopping/shopping'
import type { IngredientSuggestion } from '@/components/shopping/shopping-item-autocomplete'
import type { ShoppingItemChange } from '@/components/shopping/shopping-item-draft'
import type { LocationOption, StockLocation } from '@/components/stock/stock'

const NO_AISLE_LOCATIONS = new Map<Aisle, StockLocation>()

type ShoppingListScreenProps = {

  /** Last day of the planned meals the list covers. */
  readonly until: Temporal.PlainDate;

  /** Where the items of each aisle are usually put away, by aisle code; the pantry for an aisle missing here. */
  readonly aisleLocations?: Map<Aisle, StockLocation>;

  /** Labels of the aisles, by code. */
  readonly aisles?: AisleOption[];

  /** Changes were refused; shown in a Toast until onDismissError. */
  readonly changeError?: string;

  /** The list could not be loaded. */
  readonly hasError?: boolean;
  readonly isLoading?: boolean;
  readonly items?: ShoppingItem[];

  /** Where checked items can be put away. */
  readonly locations?: LocationOption[];

  /** Date of the shown list while offline: nothing can be put away, nor any ingredient created. */
  readonly offlineSince?: Temporal.Instant;
  readonly onAddIngredient?: (id: string) => void;
  readonly onChangeItem?: (id: string, change: ShoppingItemChange) => void;

  /** Makes the period pressable, to choose its last day. */
  readonly onChangePeriod?: () => void;
  readonly onCheckItem?: (id: string, isChecked: boolean) => void;

  /** Offers « Créer « … » » for the typed text. */
  readonly onCreateIngredient?: (name: string) => void;
  readonly onDismissError?: () => void;
  readonly onOpenPlanning?: () => void;

  /** Moves the checked items to the stock. */
  readonly onPutAway?: (locations: { [id: string]: StockLocation; }) => void;
  readonly onQueryChange?: (query: string) => void;

  /** Called at once; the Toast then offers onRestoreItem for a few seconds. */
  readonly onRemoveItem?: (id: string) => void;
  readonly onRestoreItem?: (item: ShoppingItem) => void;
  readonly onRetry?: () => void;

  /** Puts a stocked ingredient back in the list. */
  readonly onUnstock?: (id: string) => void;

  /** Ingredients of the planned meals that the stock already covers. */
  readonly stocked?: StockedIngredient[];

  /** Known ingredients matching the typed text. */
  readonly suggestions?: IngredientSuggestion[];
  readonly testID?: string;
  readonly units?: UnitOption[];
}

const ShoppingListScreen = ({
  testID,
  aisleLocations = NO_AISLE_LOCATIONS,
  aisles = [],
  changeError,
  hasError = false,
  isLoading = false,
  items = [],
  locations = [],
  offlineSince,
  onAddIngredient,
  onChangeItem,
  onChangePeriod,
  onCheckItem,
  onCreateIngredient,
  onDismissError,
  onOpenPlanning,
  onPutAway,
  onQueryChange,
  onRemoveItem,
  onRestoreItem,
  onRetry,
  onUnstock,
  stocked = [],
  suggestions,
  units = [],
  until,
}: ShoppingListScreenProps) => {
  const { t } = useLingui()
  const itemSheet = useSheet<ShoppingItem>()
  const [isOfflineToastVisible, setIsOfflineToastVisible] = useState(false)

  if (hasError) {
    return <TabErrorScreen error={{ onRetry, title: t`Impossible de charger la liste` }} testID={testID} title={t`Courses`} />
  }

  const shownItem = items.find(({ id }) => {
    return id === itemSheet.content?.id
  }) ?? itemSheet.content

  return (
    <TabScreen
      overlays={
        (
          <ShoppingItemEditor
            changeError={changeError}
            isOfflineToastVisible={isOfflineToastVisible}
            item={shownItem}
            onChangeItem={onChangeItem}
            onDismiss={itemSheet.close}
            onDismissError={onDismissError}
            onDismissOfflineToast={
              () => {
                setIsOfflineToastVisible(false)
              }
            }
            onRemoveItem={onRemoveItem}
            onRestoreItem={onRestoreItem}
            units={units}
            visible={itemSheet.visible}
          />
        )
      }
      testID={testID}
      title={t`Courses`}
    >
      {offlineSince !== undefined && <ShoppingOfflineBanner since={offlineSince} />}
      <ShoppingListContent
        aisleLocations={aisleLocations}
        aisles={aisles}
        isLoading={isLoading}
        items={items}
        locations={locations}
        onAddIngredient={onAddIngredient}
        onChangePeriod={onChangePeriod}
        onCheckItem={onCheckItem}
        onCreateIngredient={onCreateIngredient}
        onOfflinePress={
          offlineSince === undefined
            ? undefined
            : () => {
                setIsOfflineToastVisible(true)
              }
        }
        onOpenItem={itemSheet.open}
        onOpenPlanning={onOpenPlanning}
        onPutAway={onPutAway}
        onQueryChange={onQueryChange}
        onUnstock={onUnstock}
        stocked={stocked}
        suggestions={suggestions}
        units={units}
        until={until}
      />
    </TabScreen>
  )
}

export { ShoppingListScreen }
export type { ShoppingListScreenProps }
