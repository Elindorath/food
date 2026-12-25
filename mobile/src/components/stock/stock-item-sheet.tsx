import { BottomSheet } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

import { ChoiceList } from '@/components/choice-list'
import { unitOptions } from '@/components/recipe/recipe-form'
import { useSheetInsets } from '@/hooks/use-sheet-insets'
import { useSteps } from '@/hooks/use-steps'

import { ExpiryDatePicker } from './expiry-date-picker'
import { StockItemDetails } from './stock-item-details'

import type { Reminder } from '@/account/settings'
import type { UnitOption } from '@/components/recipe/recipe-form'

import type { LocationOption, StockItemChange, StockItemDraft } from './stock'

export type StockItemSheetProps = {
  readonly locations: LocationOption[];
  readonly onChange: (change: StockItemChange) => void;
  readonly onDismiss: () => void;

  /** Earliest day the date can be chosen. */
  readonly today: Temporal.PlainDate;
  readonly units: UnitOption[];
  readonly visible: boolean;

  /** Kept while the sheet closes. */
  readonly item?: StockItemDraft;

  /** Under the location, when it was proposed from the ingredient's aisle. */
  readonly locationHint?: string;

  /** New item: « Annuler » / « Ajouter ». */
  readonly onAdd?: () => void;

  /** Item already in the stock: « Retirer du stock ». */
  readonly onRemove?: () => void;

  /** Reminders as set in the account. */
  readonly reminder?: Pick<Reminder, 'daysBefore' | 'enabled'>;

  /** Notifications were refused: the date is kept without a reminder. */
  readonly remindersDisabled?: boolean;
}

type Step = 'date' | 'item' | 'location' | 'unit'

type StockItemOptionsProps = {
  readonly item: StockItemDraft;
  readonly locations: LocationOption[];
  readonly onChoose: (change: StockItemChange) => void;
  readonly step: Exclude<Step, 'item'>;
  readonly today: Temporal.PlainDate;
  readonly units: UnitOption[];
}

/** Quantity, unit, location, date and basic status of a stock item. Options open in the same sheet. */
export const StockItemSheet = ({
  item,
  locationHint,
  locations,
  onAdd,
  onChange,
  onDismiss,
  onRemove,
  reminder,
  remindersDisabled,
  today,
  units,
  visible,
}: StockItemSheetProps) => {
  const { t } = useLingui()
  const insets = useSheetInsets()
  const { back, goTo, step } = useSteps<Step>('item')

  const close = () => {
    back()
    onDismiss()
  }

  const choose = (change: StockItemChange) => {
    onChange(change)
    back()
  }

  const titles: { [Key in Step]: string | undefined } = {
    date: t`À consommer avant`,
    item: item?.name,
    location: t`Emplacement`,
    unit: t`Unité`,
  }

  return (
    <BottomSheet
      actions={
        (onAdd !== undefined && step === 'item')
          ? [
              { label: t`Annuler`, onPress: close },
              { label: t`Ajouter`, onPress: () => {
                back()
                onAdd()
              } },
            ]
          : undefined
      }
      bottomInset={insets.bottom}
      onBack={step === 'item' ? undefined : back}
      onDismiss={close}
      title={titles[step]}
      topInset={insets.top}
      visible={visible}
    >
      {
        item !== undefined && (
          step === 'item'
            ? (
                <StockItemDetails
                  item={item}
                  locationHint={locationHint}
                  locations={locations}
                  onChange={onChange}
                  onOpen={goTo}
                  onRemove={onRemove}
                  reminder={reminder}
                  remindersDisabled={remindersDisabled}
                  units={units}
                />
              )
            : <StockItemOptions item={item} locations={locations} onChoose={choose} step={step} today={today} units={units} />
        )
      }
    </BottomSheet>
  )
}

/** The options of a field, which replace the item's fields in the sheet. */
const StockItemOptions = ({ item, locations, onChoose, step, today, units }: StockItemOptionsProps) => {
  switch (step) {
    case 'date': {
      return (
        <ExpiryDatePicker
          onChange={
            (expiresOn) => {
              onChoose({ expiresOn })
            }
          }
          today={today}
          value={item.expiresOn}
        />
      )
    }
    case 'location': {
      return (
        <ChoiceList
          onSelect={
            (location) => {
              onChoose({ location })
            }
          }
          options={locations}
          selected={item.location}
        />
      )
    }
    case 'unit': {
      return (
        <ChoiceList
          onSelect={
            (unitCode) => {
              onChoose({ unitCode })
            }
          }
          options={unitOptions(units, item.unitCode)}
          selected={item.unitCode}
        />
      )
    }
  }
}
