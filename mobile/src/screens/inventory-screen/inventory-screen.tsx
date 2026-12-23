import { ErrorState, Header, ScreenLayout } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { InventoryContent } from '@/components/stock/inventory-content'
import { InventoryOverlays } from '@/components/stock/inventory-overlays'
import { useItemSheet } from '@/components/stock/use-item-sheet'
import { useSheet } from '@/hooks/use-sheet'

import type { Reminder } from '@/account/settings'
import type { UnitOption } from '@/components/recipe/recipe-form'
import type { InventoryContentProps } from '@/components/stock/inventory-content'
import type { InventoryToast } from '@/components/stock/inventory-overlays'
import type { LocationOption, PendingStockItem, StockItem, StockItemChange, StockItemDraft, StockSuggestion } from '@/components/stock/stock'

export type InventoryScreenProps = {

  /** Notifications were never asked: the first item saved with a date asks for them. */
  readonly askReminders?: boolean;

  /** A change could not be saved; shown in a Toast until onDismissError. */
  readonly changeError?: string;

  /** The stock could not be loaded. */
  readonly hasError?: boolean;
  readonly isLoading?: boolean;
  readonly items?: StockItem[];

  /** Storage locations, in the order of the stock. */
  readonly locations?: LocationOption[];

  /** Date of the shown stock while offline: the screen is read-only. */
  readonly offlineSince?: Temporal.Instant;

  readonly onAddItem?: (item: StockItemDraft, ingredientId: string) => void;

  /** Called once the item sheet closes, with the fields changed in it; at once when the item is made a basic. */
  readonly onChangeItem?: (id: string, change: StockItemChange) => void;
  readonly onCookWithStock?: () => void;

  /** Offers « Créer « … » » for the typed text; `start` starts an item from the ingredient created. */
  readonly onCreateIngredient?: NonNullable<InventoryContentProps['onCreateIngredient']>;
  readonly onDismissError?: () => void;

  /** Called from « Activer les rappels », before the system request. */
  readonly onEnableReminders?: () => void;

  /** Called once requestedItemId was handled, whether the item is still in the stock or not. */
  readonly onOpenRequestedItem?: () => void;
  readonly onOpenShoppingList?: () => void;
  readonly onPostponeReminders?: () => void;
  readonly onQueryChange?: (query: string) => void;

  /** Called at once; the Toast then offers onRestoreItem for a few seconds. */
  readonly onRemoveItem?: (id: string) => void;
  readonly onRestoreItem?: (item: StockItem) => void;
  readonly onRetry?: () => void;

  /** Reminders as set in the account: turned off, they are not offered. */
  readonly reminder?: Reminder;

  /** Notifications were refused or postponed. */
  readonly remindersDisabled?: boolean;

  /** Item whose sheet opens at once, as if it was pressed. */
  readonly requestedItemId?: string;

  /** Known ingredients matching the typed text. */
  readonly suggestions?: StockSuggestion[];
  readonly testID?: string;

  /** Day the dates are compared with. */
  readonly today?: Temporal.PlainDate;
  readonly units?: UnitOption[];
}

export const InventoryScreen = ({
  requestedItemId,
  testID,
  askReminders,
  changeError,
  hasError = false,
  isLoading = false,
  items = [],
  locations = [],
  offlineSince,
  onAddItem,
  onChangeItem,
  onCookWithStock,
  onCreateIngredient,
  onDismissError,
  onEnableReminders,
  onOpenRequestedItem,
  onOpenShoppingList,
  onPostponeReminders,
  onQueryChange,
  onRemoveItem,
  onRestoreItem,
  onRetry,
  reminder,
  remindersDisabled = false,
  suggestions,
  today = Temporal.Now.plainDateISO(),
  units = [],
}: InventoryScreenProps) => {
  const insets = useSafeAreaInsets()
  const { t } = useLingui()
  const draftSheet = useSheet<PendingStockItem>()
  const [toast, setToast] = useState<InventoryToast>()

  /** Read-only offline: the controls stay visible and explain why they do nothing. */
  const unlessOffline = (action: () => void) => {
    if (offlineSince === undefined) {
      action()
    } else {
      setToast({ kind: 'offline' })
    }
  }

  const itemSheet = useItemSheet(items, { requestedItemId, guard: unlessOffline, onChangeItem, onOpenRequestedItem, units })

  if (hasError) {
    return (
      <View style={styles.errorScreen(insets.top)} testID={testID}>
        <Header title={t`Stock`} />
        <View style={styles.error}>
          <ErrorState
            message={t`Vérifiez votre connexion, puis réessayez.`}
            onRetry={onRetry}
            title={t`Impossible de charger le stock`}
          />
        </View>
      </View>
    )
  }

  const remove = (item: StockItem) => {
    // The item as it is in the stock, not as its sheet shows it: « Annuler » puts the exact quantity back.
    const stocked = items.find(({ id }) => {
      return id === item.id
    }) ?? item

    itemSheet.discard()
    onRemoveItem?.(item.id)
    setToast({ item: stocked, kind: 'removed' })
  }

  return (
    <View style={styles.screen} testID={testID}>
      <ScreenLayout bottomInset={insets.bottom} header={{ title: t`Stock` }} topInset={insets.top}>
        <InventoryContent
          isLoading={isLoading}
          items={items}
          locations={locations}
          offlineSince={offlineSince}
          onCookWithStock={onCookWithStock}
          onCreateIngredient={onCreateIngredient}
          onOfflinePress={
            () => {
              setToast({ kind: 'offline' })
            }
          }
          onOpenItem={itemSheet.open}
          onOpenShoppingList={onOpenShoppingList}
          onQueryChange={onQueryChange}
          onRemoveBasic={
            (item) => {
              unlessOffline(() => {
                remove(item)
              })
            }
          }
          onStartItem={draftSheet.open}
          suggestions={suggestions}
          today={today}
          units={units}
        />
      </ScreenLayout>
      <InventoryOverlays
        askReminders={askReminders}
        bottomInset={insets.bottom}
        changeError={changeError}
        draft={draftSheet.content}
        isDraftSheetVisible={draftSheet.visible}
        isItemSheetVisible={itemSheet.visible}
        locations={locations}
        onAddItem={onAddItem}
        onChangeDraft={
          (change) => {
            draftSheet.update((current) => {
              return current && { ...current, draft: { ...current.draft, ...change } }
            })
          }
        }
        onChangeOpenItem={itemSheet.change}
        onDismissDraftSheet={draftSheet.close}
        onDismissError={onDismissError}
        onDismissItemSheet={itemSheet.dismiss}
        onDismissToast={
          () => {
            setToast(undefined)
          }
        }
        onEnableReminders={onEnableReminders}
        onPostponeReminders={onPostponeReminders}
        onRemoveItem={remove}
        onRestoreItem={onRestoreItem}
        openItem={itemSheet.content}
        reminder={reminder}
        remindersDisabled={remindersDisabled}
        toast={toast}
        today={today}
        topInset={insets.top}
        units={units}
      />
    </View>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    error: {
      flex: 1,
      justifyContent: 'center',
    },
    screen: {
      flex: 1,
    },
    errorScreen: (topInset: number) => {
      return {
        backgroundColor: theme.colors.background.default,
        flex: 1,
        paddingTop: topInset,
      }
    },
  }
})
