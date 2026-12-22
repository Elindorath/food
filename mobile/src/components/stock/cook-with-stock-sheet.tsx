import { BottomSheet, SelectableItem, spacing, Text } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { parseQuantity } from '@/components/recipe/recipe-form'
import { formatQuantity, formatShortDate } from '@/utils/formatters'

import { toStockIngredients } from './stock'

import type { I18n } from '@lingui/core'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { StockIngredient, StockItem } from './stock'

/** Most ingredients a search takes. */
const MAX_INGREDIENTS = 20

type CookWithStockSheetProps = {
  readonly items: StockItem[];
  readonly onDismiss: () => void;

  /** The chosen ingredients, in the order of the list. */
  readonly onSubmit: (ingredientIds: string[]) => void;
  readonly today: Temporal.PlainDate;
  readonly units: UnitOption[];
  readonly visible: boolean;
  readonly bottomInset?: number;
  readonly topInset?: number;
}

/** « Cuisiner avec ce que j'ai »: the ingredients in stock, those to use soon checked at each opening. */
export const CookWithStockSheet = ({ bottomInset, items, onDismiss, onSubmit, today, topInset, units, visible }: CookWithStockSheetProps) => {
  const { i18n, t } = useLingui()
  const ingredients = toStockIngredients(items, today)
  const [checked, setChecked] = useChecked(visible, ingredients)
  const isTooMany = checked.length > MAX_INGREDIENTS

  return (
    <BottomSheet
      actions={
        [
          { label: t`Annuler`, onPress: onDismiss },
          {
            disabled: checked.length === 0 || isTooMany,
            label: t`Voir les recettes`,
            onPress: () => {
              onSubmit(ingredients.filter(({ ingredientId }) => {
                return checked.includes(ingredientId)
              }).map(({ ingredientId }) => {
                return ingredientId
              }))
            },
          },
        ]
      }
      bottomInset={bottomInset}
      onDismiss={onDismiss}
      title={t`Cuisiner avec ce que j’ai`}
      topInset={topInset}
      visible={visible}
    >
      {
        visible && (
          <View style={styles.content}>
            <Text textColor={isTooMany ? 'warning' : 'secondary'}>
              {
                isTooMany
                  ? t`Choisissez ${MAX_INGREDIENTS} ingrédients au plus.`
                  : t`Les ingrédients à consommer bientôt sont cochés.`
              }
            </Text>
            <View>
              {
                ingredients.map((ingredient, index) => {
                  return (
                    <SelectableItem
                      caption={ingredient.expiringOn && t`À consommer avant le ${ph({ date: formatShortDate(i18n, ingredient.expiringOn) })}`}
                      checked={checked.includes(ingredient.ingredientId)}
                      key={ingredient.ingredientId}
                      onChange={
                        (isChecked) => {
                          setChecked(isChecked
                            ? [...checked, ingredient.ingredientId]
                            : checked.filter((id) => {
                                return id !== ingredient.ingredientId
                              }))
                        }
                      }
                      showDivider={index < ingredients.length - 1}
                      tone={ingredient.expiringOn === undefined ? 'neutral' : 'warning'}
                      value={amountOf(i18n, ingredient, units)}
                    >
                      {ingredient.name}
                    </SelectableItem>
                  )
                })
              }
            </View>
          </View>
        )
      }
    </BottomSheet>
  )
}

// The quantity of an ingredient in a single batch of known quantity; none for several batches.
const amountOf = (i18n: I18n, { batches }: StockIngredient, units: UnitOption[]) => {
  if (batches.length !== 1) {
    return undefined
  }

  const [batch] = batches
  const quantity = parseQuantity(batch.quantity ?? '')

  if (quantity === undefined) {
    return undefined
  }

  const unit = units.find(({ code }) => {
    return code === batch.unitCode
  })

  return [formatQuantity(i18n, quantity), unit?.abbreviation].filter(Boolean).join(' ')
}

/**
 * The checked ingredients: those to use soon until one is checked or unchecked, again at each opening of the sheet,
 * the stock loaded meanwhile included.
 */
const useChecked = (isVisible: boolean, ingredients: StockIngredient[]) => {
  const [chosen, setChosen] = useState<string[]>()
  const [wasVisible, setWasVisible] = useState(isVisible)

  if (isVisible !== wasVisible) {
    setWasVisible(isVisible)
    setChosen(undefined)
  }

  const checked = chosen ?? ingredients.filter(({ expiringOn }) => {
    return expiringOn !== undefined
  }).map(({ ingredientId }) => {
    return ingredientId
  })

  return [checked, setChosen] as const
}

const styles = StyleSheet.create({
  content: {
    gap: spacing['3'],
  },
})
