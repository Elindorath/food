import { BottomSheet, Dialog, ListItem } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

export type RecipeActionsProps = {
  readonly onDismiss: () => void;
  readonly visible: boolean;
  readonly bottomInset?: number;

  /** Called once the deletion is confirmed. */
  readonly onDelete?: () => void;
  readonly onEdit?: () => void;
  readonly topInset?: number;
}

/** Sheet of actions on a recipe; deleting asks for confirmation first. */
export const RecipeActions = ({ bottomInset, onDelete, onDismiss, onEdit, topInset, visible }: RecipeActionsProps) => {
  const { t } = useLingui()
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)

  return (
    <>
      <BottomSheet bottomInset={bottomInset} onDismiss={onDismiss} showClose={false} topInset={topInset} visible={visible}>
        {
          onEdit !== undefined && (
            <ListItem
              leadingIcon="pencil"
              onPress={
                () => {
                  onDismiss()
                  onEdit()
                }
              }
              showDivider={onDelete !== undefined}
            >
              {t`Modifier la recette`}
            </ListItem>
          )
        }
        {
          onDelete !== undefined && (
            <ListItem
              leadingIcon="trash2"
              onPress={
                () => {
                  onDismiss()
                  setIsConfirmingDelete(true)
                }
              }
              destructive
            >
              {t`Supprimer la recette`}
            </ListItem>
          )
        }
      </BottomSheet>
      <Dialog
        actions={
          [
            { label: t`Annuler`, variant: 'secondary', onPress: () => {
              setIsConfirmingDelete(false)
            } },
            { label: t`Supprimer`, variant: 'destructive', onPress: () => {
              setIsConfirmingDelete(false)
              onDelete?.()
            } },
          ]
        }
        message={t`Les repas déjà planifiés la garderont, marquée comme archivée. Cette action est définitive.`}
        onDismiss={
          () => {
            setIsConfirmingDelete(false)
          }
        }
        title={t`Supprimer cette recette ?`}
        visible={isConfirmingDelete}
      />
    </>
  )
}
