import { spacing } from '@food/design-system'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { StepIndicator } from './step-indicator'

import type { StepIndicatorProps } from './step-indicator'

type Step = Omit<StepIndicatorProps, 'stepNumber' | 'testID'> & {

  /** Defaults to the step's position, starting at 1. */
  stepNumber?: number;
}

type StepListProps = {
  readonly steps: Step[];
  readonly testID?: string;
}

const StepList = ({ testID, steps }: StepListProps) => {
  return (
    <View style={styles.list} testID={testID}>
      {
        steps.map((step, index) => {
          // eslint-disable-next-line @eslint-react/no-array-index-key -- Displayed steps are never reordered and have no id: their position identifies them
          return <StepIndicator key={index} {...step} stepNumber={step.stepNumber ?? index + 1} />
        })
      }
    </View>
  )
}

const styles = StyleSheet.create({
  list: {
    gap: spacing['4'],
  },
})

export { StepList }
export type { Step, StepListProps }
