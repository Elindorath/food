import { Button, Disclosure, spacing, Stepper, Text } from '@food/design-system'
import { msg, ph, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { IngredientChecklist } from './ingredient-checklist'
import { IngredientList } from './ingredient-list'

import type { I18n } from '@lingui/core'

import type { Ingredient } from './ingredient-list'

type RecipeIngredientsSectionProps = {

  /** Positions of the checked ingredients. */
  readonly checked: number[];
  readonly ingredients: Ingredient[];

  /** Turns the ingredients into a checklist. */
  readonly isCooking: boolean;

  /** Ingredients the stock lacks and the shopping list does not hold. */
  readonly missingCount?: number;
  readonly onToggle?: (index: number) => void;

  /** The servings the quantities are for, set with a Stepper. */
  readonly servings?: Servings;
  readonly shoppingAction?: ShoppingAction;
}

type Servings = {
  value: number;
  disabled?: boolean;
  onChange?: (servings: number) => void;
}

/** Below the list: add what the stock lacks to the shopping list, or open it once they are there. */
type ShoppingAction = { count: number; isAdding: boolean; kind: 'add'; onPress: () => void; } | { kind: 'view'; onPress: () => void; }

const MAX_SERVINGS = 100
const MIN_SERVINGS = 1

/** The ingredients of a recipe, as a list or, while cooking, as a checklist. */
export const RecipeIngredientsSection = ({ checked, ingredients, isCooking, missingCount = 0, onToggle, servings, shoppingAction }: RecipeIngredientsSectionProps) => {
  const { i18n, t } = useLingui()

  return (
    <View style={styles.ingredients}>
      <Disclosure
        level="h4"
        summary={
          isCooking
            ? t`${ph({ ready: checked.length })} / ${ph({ total: ingredients.length })} prêts`
            : formatSummary(i18n, missingCount, ingredients.length)
        }
        title={t`Ingrédients`}
        defaultExpanded
      >
        {
          servings !== undefined && (
            <View style={styles.servings}>
              <Text>
                {t`Portions`}
              </Text>
              <Stepper
                disabled={servings.disabled}
                max={MAX_SERVINGS}
                min={MIN_SERVINGS}
                onChange={servings.onChange}
                value={servings.value}
              />
            </View>
          )
        }
        {
          isCooking
            ? <IngredientChecklist checked={checked} ingredients={ingredients} onToggle={onToggle} />
            : <IngredientList ingredients={ingredients} />
        }
        {
          !isCooking && shoppingAction !== undefined && (
            <View style={styles.shopping}>
              {
                shoppingAction.kind === 'add'
                  ? (
                      <Button loading={shoppingAction.isAdding} onPress={shoppingAction.onPress} variant="secondary" fullWidth>
                        {formatAddMissing(i18n, shoppingAction.count)}
                      </Button>
                    )
                  : (
                      <Button onPress={shoppingAction.onPress} variant="ghost" fullWidth>
                        {t`Voir la liste de courses`}
                      </Button>
                    )
              }
            </View>
          )
        }
      </Disclosure>
    </View>
  )
}

const formatAddMissing = (i18n: I18n, count: number) => {
  return i18n._(msg`${plural(count, { one: 'Ajouter # manquant aux courses', other: 'Ajouter # manquants aux courses' })}`)
}

/** @returns e.g. « 2 manquants sur 4 », or « 4 ingrédients » when nothing is missing */
const formatSummary = (i18n: I18n, missing: number, total: number) => {
  return i18n._(
    missing > 0
      ? msg`${plural(missing, { one: '# manquant', other: '# manquants' })} sur ${total}`
      : msg`${plural(total, { one: '# ingrédient', other: '# ingrédients' })}`,
  )
}

const styles = StyleSheet.create({
  ingredients: {
    paddingHorizontal: spacing['4'],
  },
  servings: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing['2'],
  },
  shopping: {
    paddingTop: spacing['4'],
  },
})

export type { RecipeIngredientsSectionProps, ShoppingAction }
