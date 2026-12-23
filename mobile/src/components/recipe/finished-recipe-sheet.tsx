import { BottomSheet, FormField, Rating, SelectableItem, spacing, Text } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { formatAmount } from './shown-quantity'

import type { I18n } from '@lingui/core'

import type { FinishChoice, FinishedRecipe, UsedIngredient } from './finished-recipe'
import type { UnitOption } from './recipe-form'
import type { ReviewChange } from './reviews'

type FinishedRecipeSheetProps = {

  /** « Valider » calls it with the review once changed and the checked ingredients, « Ignorer » with neither. */
  readonly onComplete: (choice: FinishChoice) => void;
  readonly servings: number;
  readonly bottomInset?: number;

  /** What the sheet shows; it is open while there is one. */
  readonly finished?: FinishedRecipe;

  /** Closes the sheet without finishing. */
  readonly onDismiss?: () => void;
  readonly topInset?: number;
}

type UsedIngredientRowProps = {
  readonly checked: boolean;
  readonly ingredient: UsedIngredient;
  readonly onChange: (isChecked: boolean) => void;
  readonly showDivider: boolean;
  readonly units: UnitOption[];
}

const MAX_REMARK_LENGTH = 1_000
const NO_INGREDIENTS: UsedIngredient[] = []
const NO_REVIEW: ReviewChange = {}

/**
 * « Recette terminée »: « Comment c'était ? », starting from the review the user has already, then, when the stock holds
 * some of the ingredients, what cooking took from it, each ingredient checked until unchecked.
 */
export const FinishedRecipeSheet = ({ bottomInset, finished, onComplete, onDismiss, servings, topInset }: FinishedRecipeSheetProps) => {
  const { i18n, t } = useLingui()
  const ingredients = finished?.ingredients ?? NO_INGREDIENTS
  const review = finished?.review ?? NO_REVIEW
  const [unchecked, setUnchecked] = useState<string[]>([])
  const [draft, setDraft] = useDraft(finished, review)

  const complete = (choice: FinishChoice) => {
    setUnchecked([])
    onComplete(choice)
  }

  return (
    <BottomSheet
      actions={
        [
          {
            label: t`Ignorer`,
            onPress: () => {
              complete({ ingredients: [] })
            },
          },
          {
            label: t`Valider`,
            onPress: () => {
              complete({
                ingredients: ingredients.filter(({ ingredientId }) => {
                  return !unchecked.includes(ingredientId)
                }),
                review: isChanged(review, draft) ? draft : undefined,
              })
            },
          },
        ]
      }
      bottomInset={bottomInset}
      onDismiss={
        () => {
          setUnchecked([])
          onDismiss?.()
        }
      }
      title={t`Recette terminée`}
      topInset={topInset}
      visible={finished !== undefined}
    >
      {
        finished !== undefined && (
          <View style={styles.content}>
            <View style={styles.part}>
              <Text variant="h5">
                <Trans>
                  {'Comment c’était ?'}
                </Trans>
              </Text>
              <Rating
                accessibilityLabel={t`Votre note`}
                onChange={
                  (value) => {
                    setDraft({ ...draft, value })
                  }
                }
                size="large"
                value={draft.value ?? 0}
              />
              <FormField
                editable={draft.value !== undefined}
                helperText={t`Facultative.`}
                label={t`Remarque`}
                maxLength={MAX_REMARK_LENGTH}
                onChangeText={
                  (remark) => {
                    setDraft({ ...draft, remark })
                  }
                }
                placeholder={t`Une remarque pour la prochaine fois ?`}
                value={draft.remark ?? ''}
                multiline
              />
            </View>
            {
              ingredients.length > 0 && (
                <View style={styles.part}>
                  <View style={styles.intro}>
                    <Text variant="h5">
                      <Trans>
                        {'Mettre à jour le stock'}
                      </Trans>
                    </Text>
                    <Text textColor="secondary" variant="bodySmall">
                      {formatHelp(i18n, servings)}
                    </Text>
                  </View>
                  <View>
                    {
                      ingredients.map((ingredient, index) => {
                        return (
                          <UsedIngredientRow
                            checked={!unchecked.includes(ingredient.ingredientId)}
                            ingredient={ingredient}
                            key={ingredient.ingredientId}
                            onChange={
                              (isChecked) => {
                                setUnchecked(isChecked ? without(unchecked, ingredient.ingredientId) : [...unchecked, ingredient.ingredientId])
                              }
                            }
                            showDivider={index < ingredients.length - 1}
                            units={finished.units}
                          />
                        )
                      })
                    }
                  </View>
                </View>
              )
            }
          </View>
        )
      }
    </BottomSheet>
  )
}

const formatHelp = (i18n: I18n, servings: number) => {
  return i18n._(msg`${plural(servings, {
    one: 'Ingrédients utilisés pour # portion. Décochez ce que vous n’avez pas pris dans le stock.',
    other: 'Ingrédients utilisés pour # portions. Décochez ce que vous n’avez pas pris dans le stock.',
  })}`)
}

/** A remark without a rating is not a review: only a changed rating, or a changed remark under one, counts. */
const isChanged = (review: ReviewChange, draft: ReviewChange) => {
  return draft.value !== undefined && (draft.value !== review.value || (draft.remark ?? '').trim() !== (review.remark ?? '').trim())
}

/** « −250 g » taken, then « Reste 750 g », or « Épuisé (la recette en demande 200 g) » when cooking empties the stock. */
const UsedIngredientRow = ({ checked, ingredient, onChange, showDivider, units }: UsedIngredientRowProps) => {
  const { i18n, t } = useLingui()
  const isEmptied = ingredient.left === 0
  const { unitCode } = ingredient
  const needed = formatAmount(i18n, { quantity: ingredient.needed, unitCode }, { units })
  const left = formatAmount(i18n, { quantity: ingredient.left, unitCode }, { units })

  return (
    <SelectableItem
      caption={isEmptied ? t`Épuisé (la recette en demande ${needed})` : t`Reste ${left}`}
      checked={checked}
      onChange={onChange}
      showCaptionIcon={isEmptied}
      showDivider={showDivider}
      tone={isEmptied ? 'warning' : 'neutral'}
      value={`−${formatAmount(i18n, { quantity: ingredient.taken, unitCode }, { units })}`}
    >
      {ingredient.name}
    </SelectableItem>
  )
}

/** The review being written, started again from `review` at each opening of the sheet. */
const useDraft = (finished: FinishedRecipe | undefined, review: ReviewChange) => {
  const [draft, setDraft] = useState(review)
  const [shown, setShown] = useState(finished)

  if (finished !== shown) {
    setShown(finished)
    setDraft(review)
  }

  return [draft, setDraft] as const
}

const without = (ids: string[], id: string) => {
  return ids.filter((other) => {
    return other !== id
  })
}

const styles = StyleSheet.create({
  content: {
    gap: spacing['6'],
  },
  intro: {
    gap: spacing['1'],
  },
  part: {
    gap: spacing['3'],
  },
})
