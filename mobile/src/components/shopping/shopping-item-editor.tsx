import { spacing, Toast } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { FloatingToast } from '@/components/floating-toast'
import { useSheetInsets } from '@/hooks/use-sheet-insets'

import { ShoppingItemSheet } from './shopping-item-sheet'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { ShoppingItem } from './shopping'
import type { ShoppingItemChange } from './shopping-item-draft'

type ShoppingItemEditorProps = {
  readonly onDismiss: () => void;
  readonly units: UnitOption[];
  readonly visible: boolean;

  /** Changes were refused; shown in a Toast until onDismissError. */
  readonly changeError?: string;

  /** An action that needs the network was pressed offline. */
  readonly isOfflineToastVisible?: boolean;
  readonly item?: ShoppingItem;
  readonly onChangeItem?: (id: string, change: ShoppingItemChange) => void;
  readonly onDismissError?: () => void;
  readonly onDismissOfflineToast?: () => void;

  /** Called at once; the Toast then offers onRestoreItem for a few seconds. */
  readonly onRemoveItem?: (id: string) => void;
  readonly onRestoreItem?: (item: ShoppingItem) => void;
}

const UNDO_DURATION = 5_000

/** The sheet of an item, and the Toasts of the list: the undo of a removal, the changes refused, an action unavailable offline. */
const ShoppingItemEditor = ({
  changeError,
  isOfflineToastVisible = false,
  item,
  onChangeItem,
  onDismiss,
  onDismissError,
  onDismissOfflineToast,
  onRemoveItem,
  onRestoreItem,
  units,
  visible,
}: ShoppingItemEditorProps) => {
  const { t } = useLingui()
  const insets = useSheetInsets()
  const [removed, setRemoved] = useState<ShoppingItem>()

  return (
    <>
      {
        removed !== undefined && (
          <View pointerEvents="box-none" style={styles.toast}>
            <Toast
              action={
                onRestoreItem && {
                  label: t`Annuler`,
                  onPress: () => {
                    onRestoreItem(removed)
                    setRemoved(undefined)
                  },
                }
              }
              duration={UNDO_DURATION}
              key={removed.id}
              message={t`Retiré de la liste : ${ph({ name: removed.name })}`}
              onDismiss={
                () => {
                  setRemoved(undefined)
                }
              }
              testID="removed-toast"
              variant="success"
            />
          </View>
        )
      }
      {changeError !== undefined && <FloatingToast onDismiss={onDismissError} toast={{ message: changeError, variant: 'error' }} />}
      {isOfflineToastVisible && <FloatingToast onDismiss={onDismissOfflineToast} toast={{ message: t`Indisponible hors ligne`, variant: 'warning' }} />}
      <ShoppingItemSheet
        bottomInset={insets.bottom}
        item={item}
        onChange={
          (change) => {
            if (item !== undefined) {
              onChangeItem?.(item.id, change)
            }
          }
        }
        onDismiss={onDismiss}
        onRemove={
          () => {
            if (item === undefined) {
              return
            }

            onDismiss()
            onRemoveItem?.(item.id)
            setRemoved(item)
          }
        }
        topInset={insets.top}
        units={units}
        visible={visible}
      />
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

export { ShoppingItemEditor }
export type { ShoppingItemEditorProps }
