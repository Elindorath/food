import { ErrorState, Header, ScreenLayout } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { InventoryContent } from '@/components/stock/inventory-content'
import { InventoryOverlays } from '@/components/stock/inventory-overlays'
import { useSheet } from '@/hooks/use-sheet'

import type { Reminder } from '@/account/settings'
import type { UnitOption } from '@/components/recipe/recipe-form'
import type { InventoryToast } from '@/components/stock/inventory-overlays'
import type { PendingStockItem, StockItem, StockItemChange, StockItemDraft, StockSuggestion } from '@/components/stock/stock'

export type InventoryScreenProps = {

  /** Notifications were never asked: the first item saved with a date asks for them. */
  readonly askReminders?: boolean;

  /** The stock could not be loaded. */
  readonly hasError?: boolean;
  readonly isLoading?: boolean;
  readonly items?: StockItem[];

  /** Date of the shown stock while offline: the screen is read-only. */
  readonly offlineSince?: Temporal.Instant;

  /** IngredientId is missing for an ingredient created from the typed text. */
  readonly onAddItem?: (item: StockItemDraft, ingredientId?: string) => void;
  readonly onChangeItem?: (id: string, change: StockItemChange) => void;
  readonly onCookWithStock?: () => void;

  /** Called from « Activer les rappels », before the system request. */
  readonly onEnableReminders?: () => void;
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

  /** Known ingredients matching the typed text. */
  readonly suggestions?: StockSuggestion[];
  readonly testID?: string;

  /** Day the dates are compared with. */
  readonly today?: Temporal.PlainDate;
  readonly units?: UnitOption[];
}

export const InventoryScreen = ({
  testID,
  askReminders,
  hasError = false,
  isLoading = false,
  items = [],
  offlineSince,
  onAddItem,
  onChangeItem,
  onCookWithStock,
  onEnableReminders,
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
  const itemSheet = useSheet<StockItem>()
  const [toast, setToast] = useState<InventoryToast>()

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

  /** Read-only offline: the controls stay visible and explain why they do nothing. */
  const unlessOffline = (action: () => void) => {
    if (offlineSince === undefined) {
      action()
    } else {
      setToast({ kind: 'offline' })
    }
  }

  const remove = (item: StockItem) => {
    itemSheet.close()
    onRemoveItem?.(item.id)
    setToast({ item, kind: 'removed' })
  }

  return (
    <View style={styles.screen} testID={testID}>
      <ScreenLayout bottomInset={insets.bottom} header={{ title: t`Stock` }} topInset={insets.top}>
        <InventoryContent
          isLoading={isLoading}
          items={items}
          offlineSince={offlineSince}
          onCookWithStock={onCookWithStock}
          onOfflinePress={
            () => {
              setToast({ kind: 'offline' })
            }
          }
          onOpenItem={
            (item) => {
              unlessOffline(() => {
                itemSheet.open(item)
              })
            }
          }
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
        draft={draftSheet.content}
        isDraftSheetVisible={draftSheet.visible}
        isItemSheetVisible={itemSheet.visible}
        items={items}
        onAddItem={onAddItem}
        onChangeDraft={
          (change) => {
            draftSheet.update((current) => {
              return current && { ...current, draft: { ...current.draft, ...change } }
            })
          }
        }
        onChangeItem={onChangeItem}
        onDismissDraftSheet={draftSheet.close}
        onDismissItemSheet={itemSheet.close}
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
