import { ListItem } from '@food/design-system'

import type { Option } from '@/account/settings'

type ChoiceListProps<Value extends string> = {
  readonly onSelect: (value: Value) => void;
  readonly options: Array<Option<Value>>;
  readonly selected?: Value;
}

/** Single choice among options, with a check on the selected one. */
const ChoiceList = <Value extends string>({ onSelect, options, selected }: ChoiceListProps<Value>) => {
  return options.map((option, index) => {
    return (
      <ListItem
        caption={option.caption}
        key={option.value}
        onPress={
          () => {
            onSelect(option.value)
          }
        }
        showDivider={index < options.length - 1}
        trailingIcon={option.value === selected ? 'check' : undefined}
      >
        {option.label}
      </ListItem>
    )
  })
}

export { ChoiceList }
export type { ChoiceListProps }
