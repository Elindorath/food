import { BottomSheet, Input, ListItem, Select, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { ChoiceList } from '@/components/choice-list'
import { formatUnit, parseQuantity, unitOptions } from '@/components/recipe/recipe-form'
import { useSteps } from '@/hooks/use-steps'
import { formatQuantity } from '@/utils/formatters'

import { formatItemQuantity, formatUsage } from './shopping'

import type { I18n } from '@lingui/core'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { ShoppingItem } from './shopping'

/** The quantity being typed and its unit. */
type Draft = { quantity: string; unitCode?: string; }

/** The quantity added by hand, with its unit, or none. */
type ShoppingItemChange = { quantity: number | null; unitCode: string | null; }

type ShoppingItemDetailsProps = {
  readonly draft: Draft;
  readonly item: ShoppingItem;
  readonly onChangeDraft: (draft: Draft) => void;
  readonly onCommit: () => void;
  readonly onOpenUnits: () => void;
  readonly onRemove: () => void;
  readonly units: UnitOption[];
}

type ShoppingItemSheetProps = {
  /** Called when the quantity added by hand changed, once its field loses focus or its unit is chosen. */
  readonly onChange: (change: ShoppingItemChange) => void;
  readonly onDismiss: () => void;
  readonly onRemove: () => void;
  readonly units: UnitOption[];
  readonly visible: boolean;
  readonly bottomInset?: number;

  /** Kept while the sheet closes. */
  readonly item?: ShoppingItem;
  readonly topInset?: number;
}

type Step = 'item' | 'unit'

/** The change to write for an item added by hand only, or undefined when there is none. */
const changeOf = (item: ShoppingItem, draft: Draft): ShoppingItemChange | undefined => {
  const change = item.usages.length > 0 ? undefined : typedChange(draft)
  const isUnchanged = change?.quantity === (item.added?.quantity ?? null) && change.unitCode === (item.added?.unitCode ?? null)

  return isUnchanged ? undefined : change
}

/** The quantity added by hand to `item`, as its field shows it. */
const draftOf = (item: ShoppingItem | undefined, i18n: I18n): Draft => {
  const quantity = item?.added?.quantity

  return { quantity: quantity === undefined ? '' : formatQuantity(i18n, quantity), unitCode: item?.added?.unitCode }
}

/** The quantity of an item added by hand only, the meals and recipes an item is for, and its removal. */
const ShoppingItemDetails = ({ draft, item, onChangeDraft, onCommit, onOpenUnits, onRemove, units }: ShoppingItemDetailsProps) => {
  const { i18n, t } = useLingui()
  const usedIn = t`Utilisé dans`
  const { recipeNeeds = [] } = item
  const unit = units.find(({ code }) => {
    return code === draft.unitCode
  })

  return (
    <View style={styles.item}>
      {
        item.usages.length === 0 && recipeNeeds.length === 0 && (
          <View style={styles.quantity}>
            <View style={styles.quantityField}>
              <Input
                accessibilityLabel={t`Quantité`}
                keyboardType="decimal-pad"
                label={t`Quantité`}
                onBlur={onCommit}
                onChangeText={
                  (quantity) => {
                    onChangeDraft({ ...draft, quantity })
                  }
                }
                value={draft.quantity}
              />
            </View>
            <View style={styles.unitField}>
              <Select label={t`Unité`} onPress={onOpenUnits} value={formatUnit(unit)} />
            </View>
          </View>
        )
      }
      {
        (item.usages.length > 0 || recipeNeeds.length > 0) && (
          <View>
            <Text accessibilityLabel={usedIn} accessibilityRole="header" textColor="secondary" variant="captionStrong">
              {usedIn.toLocaleUpperCase(i18n.locale)}
            </Text>
            {
              item.usages.map((usage) => {
                return (
                  <ListItem
                    key={usage.mealPlanEntryId}
                    value={formatItemQuantity(i18n, { quantity: usage.quantity, unitCode: item.unitCode }, units)}
                    showDivider
                  >
                    {formatUsage(i18n, usage)}
                  </ListItem>
                )
              })
            }
            {
              recipeNeeds.map((need) => {
                return (
                  <ListItem
                    key={need.recipeId}
                    value={formatItemQuantity(i18n, { quantity: need.quantity, unitCode: item.unitCode }, units)}
                    showDivider
                  >
                    {need.recipeTitle}
                  </ListItem>
                )
              })
            }
          </View>
        )
      }
      <ListItem leadingIcon="trash2" onPress={onRemove} destructive>
        {t`Retirer de la liste`}
      </ListItem>
    </View>
  )
}

/** The meals a shopping item is for, the quantity of an item added by hand, and its removal. Units open in the same sheet. */
const ShoppingItemSheet = ({
  bottomInset,
  item,
  onChange,
  onDismiss,
  onRemove,
  topInset,
  units,
  visible,
}: ShoppingItemSheetProps) => {
  const { t } = useLingui()
  const { back, goTo, step } = useSteps<Step>('item')
  const [draft, setDraft] = useDraft(item)

  const commit = (next: Draft) => {
    const change = item === undefined ? undefined : changeOf(item, next)

    if (change !== undefined) {
      onChange(change)
    }
  }

  const renderStep = (current: ShoppingItem) => {
    if (step === 'unit') {
      return (
        <ChoiceList
          onSelect={
            (unitCode) => {
              const next = { ...draft, unitCode }

              setDraft(next)
              back()
              commit(next)
            }
          }
          options={unitOptions(units)}
          selected={draft.unitCode}
        />
      )
    }

    return (
      <ShoppingItemDetails
        draft={draft}
        item={current}
        onChangeDraft={setDraft}
        onCommit={
          () => {
            commit(draft)
          }
        }
        onOpenUnits={
          () => {
            goTo('unit')
          }
        }
        onRemove={onRemove}
        units={units}
      />
    )
  }

  const titles: { [Key in Step]: string | undefined } = { item: item?.name, unit: t`Unité` }

  return (
    <BottomSheet
      bottomInset={bottomInset}
      onBack={step === 'item' ? undefined : back}
      onDismiss={
        () => {
          back()
          onDismiss()
        }
      }
      title={titles[step]}
      topInset={topInset}
      visible={visible}
    >
      {item !== undefined && renderStep(item)}
    </BottomSheet>
  )
}

/** The quantity typed with its unit, none once cleared, or undefined while it lacks its unit or is invalid. */
const typedChange = ({ quantity, unitCode }: Draft): ShoppingItemChange | undefined => {
  if (quantity.trim() === '') {
    return { quantity: null, unitCode: null }
  }

  const value = parseQuantity(quantity)

  return (value === undefined || unitCode === undefined) ? undefined : { quantity: value, unitCode }
}

/** The quantity being typed for `item`, reset when another item opens. */
const useDraft = (item: ShoppingItem | undefined) => {
  const { i18n } = useLingui()
  const [draftItemId, setDraftItemId] = useState(item?.id)
  const [draft, setDraft] = useState(() => {
    return draftOf(item, i18n)
  })

  if (item?.id !== draftItemId) {
    setDraftItemId(item?.id)
    setDraft(draftOf(item, i18n))
  }

  return [draft, setDraft] as const
}

const UNIT_FIELD_WIDTH = 151

const styles = StyleSheet.create({
  item: {
    gap: spacing['4'],
  },
  quantity: {
    flexDirection: 'row',
    gap: spacing['3'],
  },
  quantityField: {
    flex: 1,
  },
  unitField: {
    width: UNIT_FIELD_WIDTH,
  },
})

export { ShoppingItemSheet }
export type { ShoppingItemChange, ShoppingItemSheetProps }
