import { BottomSheet, Input, ListItem, Select, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { labelOf } from '@/account/settings'
import { ChoiceList } from '@/components/choice-list'
import { formatUnit, unitOptions } from '@/components/recipe/recipe-form'
import { useSteps } from '@/hooks/use-steps'

import { aisleOptions, formatItemQuantity, formatUsage } from './shopping'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { ShoppingItem } from './shopping'

type ShoppingItemChange = Partial<Pick<ShoppingItem, 'aisle' | 'quantity' | 'unitCode'>>

type ShoppingItemDetailsProps = {
  readonly item: ShoppingItem;
  readonly onChange: (change: ShoppingItemChange) => void;
  readonly onOpen: (step: Exclude<Step, 'item'>) => void;
  readonly onRemove: () => void;
  readonly units: UnitOption[];
}

type ShoppingItemSheetProps = {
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

type Step = 'aisle' | 'item' | 'unit'

/** The item's fields, the meals it is for, and its removal. */
const ShoppingItemDetails = ({ item, onChange, onOpen, onRemove, units }: ShoppingItemDetailsProps) => {
  const { i18n, t } = useLingui()
  const usedIn = t`Utilisé dans`
  const unit = units.find(({ code }) => {
    return code === item.unitCode
  })

  return (
    <View style={styles.item}>
      <View style={styles.quantity}>
        <View style={styles.quantityField}>
          <Input
            accessibilityLabel={t`Quantité`}
            keyboardType="decimal-pad"
            label={t`Quantité`}
            onChangeText={
              (quantity) => {
                onChange({ quantity })
              }
            }
            value={item.quantity ?? ''}
          />
        </View>
        <View style={styles.unitField}>
          <Select
            label={t`Unité`}
            onPress={
              () => {
                onOpen('unit')
              }
            }
            value={formatUnit(unit)}
          />
        </View>
      </View>
      <Select
        label={t`Rayon`}
        onPress={
          () => {
            onOpen('aisle')
          }
        }
        value={labelOf(aisleOptions(i18n), item.aisle)}
      />
      {
        item.usages.length > 0 && (
          <View>
            <Text accessibilityLabel={usedIn} accessibilityRole="header" textColor="secondary" variant="captionStrong">
              {usedIn.toLocaleUpperCase(i18n.locale)}
            </Text>
            {
              item.usages.map((usage) => {
                return (
                  <ListItem
                    key={`${usage.recipeTitle}-${usage.date.toString()}-${usage.meal}`}
                    value={formatItemQuantity(usage.quantity, item.unitCode, units)}
                    showDivider
                  >
                    {formatUsage(i18n, usage)}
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

/** Quantity, unit and aisle of a shopping item, the meals it is for, and its removal. Options open in the same sheet. */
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
  const { i18n, t } = useLingui()
  const { back, goTo, step } = useSteps<Step>('item')

  const choose = (change: ShoppingItemChange) => {
    onChange(change)
    back()
  }

  const renderStep = (current: ShoppingItem) => {
    switch (step) {
      case 'aisle': {
        return (
          <ChoiceList
            onSelect={
              (aisle) => {
                choose({ aisle })
              }
            }
            options={aisleOptions(i18n)}
            selected={current.aisle}
          />
        )
      }
      case 'item': {
        return <ShoppingItemDetails item={current} onChange={onChange} onOpen={goTo} onRemove={onRemove} units={units} />
      }
      case 'unit': {
        return (
          <ChoiceList
            onSelect={
              (unitCode) => {
                choose({ unitCode })
              }
            }
            options={unitOptions(units)}
            selected={current.unitCode}
          />
        )
      }
    }
  }

  const titles: { [Key in Step]: string | undefined } = { aisle: t`Rayon`, item: item?.name, unit: t`Unité` }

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
