import { BottomSheet, SelectableItem, spacing, Text } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { formatQuantity } from '@/utils/formatters'

import type { I18n } from '@lingui/core'

import type { UsedIngredient } from './finished-recipe'

type FinishedRecipeSheetProps = {
  /** The ingredients of the recipe the stock holds; the sheet is open while there are some. */
  readonly ingredients: UsedIngredient[];


  /** « Valider » calls it with the checked ingredients, « Ignorer » with none. */
  readonly onUpdateStock: (ingredients: UsedIngredient[]) => void;
  readonly servings: number;
  readonly bottomInset?: number;

  /** Closes the sheet without finishing. */
  readonly onDismiss?: () => void;
  readonly topInset?: number;
}

type UsedIngredientRowProps = {
  readonly checked: boolean;
  readonly ingredient: UsedIngredient;
  readonly onChange: (isChecked: boolean) => void;
  readonly showDivider: boolean;
}

/** « Recette terminée »: what cooking took from the stock, each ingredient checked until unchecked. */
export const FinishedRecipeSheet = ({ bottomInset, ingredients, onDismiss, onUpdateStock, servings, topInset }: FinishedRecipeSheetProps) => {
  const { i18n, t } = useLingui()
  const [unchecked, setUnchecked] = useState<string[]>([])

  const finish = (taken: UsedIngredient[]) => {
    setUnchecked([])
    onUpdateStock(taken)
  }

  return (
    <BottomSheet
      actions={
        [
          {
            label: t`Ignorer`,
            onPress: () => {
              finish([])
            },
          },
          {
            label: t`Valider`,
            onPress: () => {
              finish(ingredients.filter(({ ingredientId }) => {
                return !unchecked.includes(ingredientId)
              }))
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
      visible={ingredients.length > 0}
    >
      <View style={styles.content}>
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
                />
              )
            })
          }
        </View>
      </View>
    </BottomSheet>
  )
}

/** @returns e.g. « 250 g », « 3 » for a unit without abbreviation */
const formatAmount = (i18n: I18n, quantity: number, unit: string) => {
  return [formatQuantity(i18n, quantity), unit].filter(Boolean).join(' ')
}

const formatHelp = (i18n: I18n, servings: number) => {
  return i18n._(msg`${plural(servings, {
    one: 'Ingrédients utilisés pour # portion. Décochez ce que vous n’avez pas pris dans le stock.',
    other: 'Ingrédients utilisés pour # portions. Décochez ce que vous n’avez pas pris dans le stock.',
  })}`)
}

/** « −250 g » taken, then « Reste 750 g », or « Épuisé (la recette en demande 200 g) » when cooking empties the stock. */
const UsedIngredientRow = ({ checked, ingredient, onChange, showDivider }: UsedIngredientRowProps) => {
  const { i18n, t } = useLingui()
  const isEmptied = ingredient.left === 0
  const needed = formatAmount(i18n, ingredient.needed, ingredient.unit)
  const left = formatAmount(i18n, ingredient.left, ingredient.unit)

  return (
    <SelectableItem
      caption={isEmptied ? t`Épuisé (la recette en demande ${needed})` : t`Reste ${left}`}
      checked={checked}
      onChange={onChange}
      showCaptionIcon={isEmptied}
      showDivider={showDivider}
      tone={isEmptied ? 'warning' : 'neutral'}
      value={`−${formatAmount(i18n, ingredient.taken, ingredient.unit)}`}
    >
      {ingredient.name}
    </SelectableItem>
  )
}

const without = (ids: string[], id: string) => {
  return ids.filter((other) => {
    return other !== id
  })
}

const styles = StyleSheet.create({
  content: {
    gap: spacing['3'],
  },
  intro: {
    gap: spacing['1'],
  },
})
