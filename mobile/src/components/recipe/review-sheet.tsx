import { BottomSheet, FormField, Rating, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import type { ReviewChange } from './reviews'

type ReviewSheetProps = {
  readonly onDismiss: () => void;

  /** « Enregistrer » calls it with the review, « Supprimer mon avis » with no value. */
  readonly onReview: (change: ReviewChange) => void;
  readonly value: number;
  readonly visible: boolean;
  readonly bottomInset?: number;
  readonly remark?: string;
  readonly topInset?: number;
}

const MAX_REMARK_LENGTH = 1_000

/** « Votre avis »: changes or removes the rating of the user and its remark. */
export const ReviewSheet = ({ bottomInset, onDismiss, onReview, remark = '', topInset, value, visible }: ReviewSheetProps) => {
  const { t } = useLingui()
  const [draft, setDraft] = useState({ remark, value })
  const [isShown, setIsShown] = useState(visible)

  // Each opening starts from the review as it is.
  if (visible !== isShown) {
    setIsShown(visible)

    if (visible) {
      setDraft({ remark, value })
    }
  }

  const close = (change?: ReviewChange) => {
    if (change !== undefined) {
      onReview(change)
    }

    onDismiss()
  }

  return (
    <BottomSheet
      actions={
        [
          {
            label: t`Supprimer mon avis`,
            variant: 'destructive',
            onPress: () => {
              close({})
            },
          },
          {
            label: t`Enregistrer`,
            onPress: () => {
              close(draft)
            },
          },
        ]
      }
      bottomInset={bottomInset}
      onDismiss={
        () => {
          close()
        }
      }
      title={t`Votre avis`}
      topInset={topInset}
      visible={visible}
    >
      <View style={styles.content}>
        <Rating
          accessibilityLabel={t`Votre note`}
          onChange={
            (rating) => {
              setDraft({ ...draft, value: rating })
            }
          }
          size="large"
          value={draft.value}
        />
        <FormField
          helperText={t`Facultative.`}
          label={t`Remarque`}
          maxLength={MAX_REMARK_LENGTH}
          onChangeText={
            (text) => {
              setDraft({ ...draft, remark: text })
            }
          }
          value={draft.remark}
          multiline
        />
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  content: {
    gap: spacing['4'],
  },
})
