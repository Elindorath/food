import { spacing, Toast } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { FloatingToast } from '@/components/floating-toast'

import { ShoppingItemSheet } from './shopping-item-sheet'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { ShoppingItem } from './shopping'
import type { ShoppingItemChange } from './shopping-item-sheet'

type ShoppingItemEditorProps = {
  readonly onDismiss: () => void;
  readonly units: UnitOption[];
  readonly visible: boolean;
  readonly bottomInset?: number;

  /** A change could not be saved; shown in a Toast until onDismissError. */
  readonly changeError?: string;
  readonly item?: ShoppingItem;
  readonly onChangeItem?: (id: string, change: ShoppingItemChange) => void;
  readonly onDismissError?: () => void;

  /** Called at once; the Toast then offers onRestoreItem for a few seconds. */
  readonly onRemoveItem?: (id: string) => void;
  readonly onRestoreItem?: (item: ShoppingItem) => void;
  readonly topInset?: number;
}

const UNDO_DURATION = 5_000

/** The sheet of an item, the Toast that undoes its removal, and the Toast of a change that could not be saved. */
const ShoppingItemEditor = ({
  bottomInset,
  changeError,
  item,
  onChangeItem,
  onDismiss,
  onDismissError,
  onRemoveItem,
  onRestoreItem,
  topInset,
  units,
  visible,
}: ShoppingItemEditorProps) => {
  const { t } = useLingui()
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
      <ShoppingItemSheet
        bottomInset={bottomInset}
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
        topInset={topInset}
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
