import { BottomSheet } from '@food/design-system'

import { ChoiceList } from '@/components/choice-list'

import type { Option } from '@/account/settings'

export type OptionSheetProps<Value extends string> = {
  readonly onDismiss: () => void;
  readonly onSelect: (value: Value) => void;
  readonly options: Array<Option<Value>>;
  readonly selected: Value;
  readonly title: string;
  readonly visible: boolean;
  readonly bottomInset?: number;
  readonly topInset?: number;
}

/** Options of a Select, with a check on the selected one. */
export const OptionSheet = <Value extends string>({
  bottomInset,
  onDismiss,
  onSelect,
  options,
  selected,
  title,
  topInset,
  visible,
}: OptionSheetProps<Value>) => {
  return (
    <BottomSheet bottomInset={bottomInset} onDismiss={onDismiss} title={title} topInset={topInset} visible={visible}>
      <ChoiceList onSelect={onSelect} options={options} selected={selected} />
    </BottomSheet>
  )
}
