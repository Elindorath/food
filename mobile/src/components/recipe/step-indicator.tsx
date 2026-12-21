import { NumberedItem } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

import { formatMinutes } from '@/utils/formatters'

export type StepIndicatorProps = {
  readonly instruction: string;
  readonly stepNumber: number;

  /** In minutes. */
  readonly duration?: number;
  readonly testID?: string;
}

export const StepIndicator = ({ testID, duration, instruction, stepNumber }: StepIndicatorProps) => {
  const { i18n } = useLingui()

  return (
    <NumberedItem
      caption={duration === undefined ? undefined : formatMinutes(i18n, duration)}
      number={stepNumber}
      testID={testID}
    >
      {instruction}
    </NumberedItem>
  )
}
