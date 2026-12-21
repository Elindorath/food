import { ChecklistItem } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'

import { formatMinutes } from '@/utils/formatters'

import type { Step } from './step-list'

export type StepChecklistProps = {

  /** Positions of the checked steps. */
  readonly checked: number[];
  readonly steps: Step[];
  readonly onToggle?: (index: number) => void;
  readonly testID?: string;
}

export const StepChecklist = ({ testID, checked, onToggle, steps }: StepChecklistProps) => {
  const { i18n } = useLingui()

  return (
    <View testID={testID}>
      {
        steps.map((step, index) => {
          return (
            <ChecklistItem
              caption={step.duration === undefined ? undefined : formatMinutes(i18n, step.duration)}
              checked={checked.includes(index)}
              // eslint-disable-next-line @eslint-react/no-array-index-key -- Displayed steps are never reordered and have no id: their position identifies them
              key={index}
              onChange={
                () => {
                  return onToggle?.(index)
                }
              }
            >
              {step.instruction}
            </ChecklistItem>
          )
        })
      }
    </View>
  )
}
