import { Input, ListItem, Select, spacing } from '@food/design-system'
import { select } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { DEFAULT_SETTINGS, labelOf } from '@/account/settings'
import { formatUnit } from '@/components/recipe/recipe-form'
import { stockLocationOptions } from '@/components/shopping/shopping'
import { device } from '@/utils/device'
import { formatDays, formatLongDate } from '@/utils/formatters'

import type { StockItemDraft } from './stock'
import type { StockItemSheetProps } from './stock-item-sheet'

type StockItemDetailsProps = Pick<StockItemSheetProps, 'locationHint' | 'onChange' | 'onRemove' | 'reminder' | 'remindersDisabled' | 'units'> & {
  readonly item: StockItemDraft;
  readonly onOpen: (step: 'date' | 'location' | 'unit') => void;
}

/** The item's fields, its basic status and its removal. */
export const StockItemDetails = ({
  item,
  locationHint,
  onChange,
  onOpen,
  onRemove,
  reminder = DEFAULT_SETTINGS.reminder,
  remindersDisabled = false,
  units,
}: StockItemDetailsProps) => {
  const { i18n, t } = useLingui()
  const reminderDelay = formatDays(i18n, reminder.daysBefore)

  const dateHint = () => {
    if (!reminder.enabled) {
      return t`Rappels désactivés dans votre compte.`
    }

    if (remindersDisabled) {
      return t`${select(device, {
        android: 'Rappels désactivés. Activez les notifications dans les paramètres.',
        other: 'Rappels désactivés. Activez les notifications dans les réglages.',
      })}`
    }

    return t`Facultatif. Rappel ${reminderDelay} avant.`
  }

  const unit = units.find(({ code }) => {
    return code === item.unitCode
  })
  const locations = stockLocationOptions(i18n)

  return (
    <View style={styles.item}>
      <View style={styles.quantity}>
        <View style={styles.quantityField}>
          <Input
            accessibilityLabel={t`Quantité`}
            editable={!item.isBasic}
            keyboardType="decimal-pad"
            label={t`Quantité`}
            onChangeText={
              (quantity) => {
                onChange({ quantity })
              }
            }
            placeholder={t`Ex. 250`}
            value={item.quantity ?? ''}
          />
        </View>
        <View style={styles.unitField}>
          <Select
            disabled={item.isBasic}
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
        helperText={locationHint}
        label={t`Emplacement`}
        onPress={
          () => {
            onOpen('location')
          }
        }
        value={labelOf(locations, item.location)}
      />
      <Select
        disabled={item.isBasic}
        helperText={dateHint()}
        label={t`À consommer avant`}
        onPress={
          () => {
            onOpen('date')
          }
        }
        placeholder={t`Choisir une date`}
        value={item.expiresOn && formatLongDate(i18n, item.expiresOn)}
      />
      <ListItem
        caption={t`Toujours en stock, sans quantité`}
        toggle={
          { value: item.isBasic, onValueChange: (isBasic) => {
            onChange({ isBasic })
          } }
        }
      >
        {t`Basique`}
      </ListItem>
      {
        onRemove !== undefined
        && (
          <ListItem leadingIcon="trash2" onPress={onRemove} destructive>
            {t`Retirer du stock`}
          </ListItem>
        )
      }
    </View>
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
