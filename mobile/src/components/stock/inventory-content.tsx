import { Banner, EmptyState } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'

import { formatDateTime } from '@/utils/formatters'

import { InventoryLists } from './inventory-lists'
import { InventorySkeleton } from './inventory-skeleton'
import { StockItemAutocomplete } from './stock-item-autocomplete'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { LocationOption, PendingStockItem, StockItem, StockSuggestion } from './stock'
import type { StockItemAutocompleteProps } from './stock-item-autocomplete'

export type InventoryContentProps = {
  readonly isLoading: boolean;
  readonly items: StockItem[];
  readonly locations: LocationOption[];
  readonly onOpenItem: (item: StockItem) => void;
  readonly onRemoveBasic: (item: StockItem) => void;

  /** Called with the item to complete before it is added. */
  readonly onStartItem: (item: PendingStockItem) => void;

  /** Day the dates are compared with. */
  readonly today: Temporal.PlainDate;
  readonly units: UnitOption[];

  /** Date of the shown stock while offline. */
  readonly offlineSince?: Temporal.Instant;

  readonly onCookWithStock?: () => void;

  /** Offers « Créer « … » » for the typed text; `start` starts an item from the ingredient created. */
  readonly onCreateIngredient?: NonNullable<StockItemAutocompleteProps['onCreateIngredient']>;

  /** Called instead of adding while offline. */
  readonly onOfflinePress?: () => void;
  readonly onOpenShoppingList?: () => void;
  readonly onQueryChange?: (query: string) => void;

  /** Known ingredients matching the typed text. */
  readonly suggestions?: StockSuggestion[];
}

/** The offline banner, the empty state, the field to add an item, and the items. */
export const InventoryContent = ({
  isLoading,
  items,
  locations,
  offlineSince,
  onCookWithStock,
  onCreateIngredient,
  onOfflinePress,
  onOpenItem,
  onOpenShoppingList,
  onQueryChange,
  onRemoveBasic,
  onStartItem,
  suggestions,
  today,
  units,
}: InventoryContentProps) => {
  const { i18n, t } = useLingui()

  return (
    <>
      {
        offlineSince !== undefined && (
          <Banner
            message={t`Le stock se consulte sans réseau. Les modifications reprendront au retour du réseau.`}
            title={t`Hors ligne · stock du ${ph({ date: formatDateTime(i18n, offlineSince) })}`}
            variant="warning"
          />
        )
      }
      {
        !isLoading && items.length === 0 && (
          <EmptyState
            action={onOpenShoppingList && { label: t`Ouvrir les courses`, onPress: onOpenShoppingList }}
            icon="package"
            message={t`Rangez vos courses ou ajoutez ce que vous avez déjà. Le stock est déduit de la liste de courses.`}
            size="inline"
            title={t`Votre stock est vide`}
          />
        )
      }
      <StockItemAutocomplete
        isOffline={offlineSince !== undefined}
        onCreateIngredient={onCreateIngredient}
        onOfflinePress={onOfflinePress}
        onQueryChange={onQueryChange}
        onStart={onStartItem}
        suggestions={suggestions}
      />
      {
        isLoading
          ? <InventorySkeleton />
          : (
              <InventoryLists
                items={items}
                locations={locations}
                onCookWithStock={onCookWithStock}
                onOpenItem={onOpenItem}
                onRemoveBasic={onRemoveBasic}
                today={today}
                units={units}
              />
            )
      }
    </>
  )
}
