import { BottomSheet } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

import { ChoiceList } from '@/components/choice-list'

import type { UnitOption } from './recipe-form'

export type UnitSheetProps = {
  readonly ingredientName: string;
  readonly onDismiss: () => void;
  readonly onSelect: (code: string) => void;
  readonly units: UnitOption[];
  readonly visible: boolean;
  readonly bottomInset?: number;
  readonly selectedCode?: string;
  readonly topInset?: number;
}

export const UnitSheet = ({
  ingredientName,
  bottomInset,
  onDismiss,
  onSelect,
  selectedCode,
  topInset,
  units,
  visible,
}: UnitSheetProps) => {
  const { t } = useLingui()

  return (
    <BottomSheet bottomInset={bottomInset} onDismiss={onDismiss} title={t`Unité · ${ingredientName}`} topInset={topInset} visible={visible}>
      <ChoiceList
        onSelect={onSelect}
        options={
          units.map((unit) => {
            return { label: unit.abbreviation === '' ? unit.name : `${unit.abbreviation} (${unit.name})`, value: unit.code }
          })
        }
        selected={selectedCode}
      />
    </BottomSheet>
  )
}
