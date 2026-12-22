import { spacing, Toast } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { FloatingToast } from '@/components/floating-toast'

import { ReminderPrompt } from './reminder-prompt'
import { StockItemSheet } from './stock-item-sheet'

import type { Reminder } from '@/account/settings'
import type { UnitOption } from '@/components/recipe/recipe-form'

import type { LocationOption, PendingStockItem, StockItem, StockItemChange, StockItemDraft } from './stock'

type InventoryOverlaysProps = {
  readonly isDraftSheetVisible: boolean;
  readonly isItemSheetVisible: boolean;

  readonly locations: LocationOption[];
  readonly onChangeDraft: (change: StockItemChange) => void;
  readonly onDismissDraftSheet: () => void;

  /** Closes the sheet of the open item; returns it when it stays in the stock. */
  readonly onDismissItemSheet: () => StockItem | undefined;
  readonly onDismissToast: () => void;

  /** Day the dates are compared with. */
  readonly today: Temporal.PlainDate;
  readonly units: UnitOption[];

  /** Notifications were never asked: the first item saved with a date asks for them. */
  readonly askReminders?: boolean;
  readonly bottomInset?: number;

  /** A change could not be saved; shown in a Toast until onDismissError. */
  readonly changeError?: string;
  readonly draft?: PendingStockItem;
  readonly onAddItem?: (item: StockItemDraft, ingredientId: string) => void;
  readonly onChangeOpenItem?: (change: StockItemChange) => void;

  /** Adds an item created from the typed text. */
  readonly onCreateItem?: (item: StockItemDraft) => void;
  readonly onDismissError?: () => void;

  /** Called from « Activer les rappels », before the system request. */
  readonly onEnableReminders?: () => void;
  readonly onPostponeReminders?: () => void;
  readonly onRemoveItem?: (item: StockItem) => void;
  readonly onRestoreItem?: (item: StockItem) => void;

  /** The item of the item sheet, with the changes made in it. */
  readonly openItem?: StockItem;

  /** Reminders as set in the account: turned off, they are not offered. */
  readonly reminder?: Reminder;

  /** Notifications were refused or postponed. */
  readonly remindersDisabled?: boolean;
  readonly toast?: InventoryToast;
  readonly topInset?: number;
}

type InventoryToast = { item: StockItem; kind: 'removed'; } | { kind: 'offline'; }

const UNDO_DURATION = 5_000

/** The Toast over the stock, the sheets of a new and of a listed item, and the offer of reminders. */
const InventoryOverlays = ({
  askReminders = false,
  bottomInset,
  changeError,
  draft,
  isDraftSheetVisible,
  isItemSheetVisible,
  locations,
  onAddItem,
  onChangeDraft,
  onChangeOpenItem,
  onCreateItem,
  onDismissDraftSheet,
  onDismissError,
  onDismissItemSheet,
  onDismissToast,
  onEnableReminders,
  onPostponeReminders,
  onRemoveItem,
  onRestoreItem,
  openItem,
  reminder = DEFAULT_SETTINGS.reminder,
  remindersDisabled,
  toast,
  today,
  topInset,
  units,
}: InventoryOverlaysProps) => {
  const { t } = useLingui()
  const [isAskingReminders, setIsAskingReminders] = useState(false)

  const askRemindersFor = ({ expiresOn }: StockItemDraft) => {
    if (expiresOn !== undefined && askReminders && reminder.enabled) {
      setIsAskingReminders(true)
    }
  }

  return (
    <>
      {
        toast !== undefined && (
          <View pointerEvents="box-none" style={styles.toast}>
            {
              toast.kind === 'removed'
                ? (
                    <Toast
                      action={
                        onRestoreItem && {
                          label: t`Annuler`,
                          onPress: () => {
                            onRestoreItem(toast.item)
                            onDismissToast()
                          },
                        }
                      }
                      duration={UNDO_DURATION}
                      key={toast.item.id}
                      message={t`${ph({ name: toast.item.name })} retiré du stock`}
                      onDismiss={onDismissToast}
                      testID="removed-toast"
                      variant="success"
                    />
                  )
                : <Toast key="offline" message={t`Indisponible hors ligne`} onDismiss={onDismissToast} variant="warning" />
            }
          </View>
        )
      }
      <StockItemSheet
        bottomInset={bottomInset}
        item={draft?.draft}
        locationHint={draft?.hasProposedLocation === true ? t`Proposé d’après le rayon de l’ingrédient.` : undefined}
        locations={locations}
        onAdd={
          () => {
            if (draft === undefined) {
              return
            }

            onDismissDraftSheet()

            if (draft.ingredientId === undefined) {
              onCreateItem?.(draft.draft)
            } else {
              onAddItem?.(draft.draft, draft.ingredientId)
            }

            askRemindersFor(draft.draft)
          }
        }
        onChange={onChangeDraft}
        onDismiss={onDismissDraftSheet}
        reminder={reminder}
        remindersDisabled={remindersDisabled}
        today={today}
        topInset={topInset}
        units={units}
        visible={isDraftSheetVisible}
      />
      <StockItemSheet
        bottomInset={bottomInset}
        item={openItem}
        locations={locations}
        onChange={
          (change) => {
            onChangeOpenItem?.(change)
          }
        }
        onDismiss={
          () => {
            const keptItem = onDismissItemSheet()

            if (keptItem !== undefined) {
              askRemindersFor(keptItem)
            }
          }
        }
        onRemove={
          () => {
            if (openItem !== undefined) {
              onRemoveItem?.(openItem)
            }
          }
        }
        reminder={reminder}
        remindersDisabled={remindersDisabled}
        today={today}
        topInset={topInset}
        units={units}
        visible={isItemSheetVisible}
      />
      <ReminderPrompt
        bottomInset={bottomInset}
        onDismiss={
          () => {
            setIsAskingReminders(false)
          }
        }
        onEnable={onEnableReminders}
        onPostpone={onPostponeReminders}
        reminder={reminder}
        topInset={topInset}
        visible={isAskingReminders}
      />
      {changeError !== undefined && <FloatingToast onDismiss={onDismissError} toast={{ message: changeError, variant: 'error' }} />}
    </>
  )
}

const styles = StyleSheet.create({
  toast: {
    bottom: spacing['3'],
    left: spacing['4'],
    position: 'absolute',
    right: spacing['4'],
  },
})

export { InventoryOverlays }
export type { InventoryOverlaysProps, InventoryToast }
