import { ContentSection } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

import { KeepAwake } from '@/components/keep-awake'

import { StepChecklist } from './step-checklist'
import { StepList } from './step-list'

import type { Step } from './step-list'

export type RecipeStepsSectionProps = {

  /** Positions of the checked steps. */
  readonly checked: number[];

  /** Turns the steps into a checklist. */
  readonly isCooking: boolean;
  readonly steps: Step[];
  readonly onToggle?: (index: number) => void;
}

/** The steps of a recipe, as a list or, while cooking, as a checklist that keeps the screen awake. */
export const RecipeStepsSection = ({ checked, isCooking, onToggle, steps }: RecipeStepsSectionProps) => {
  const { t } = useLingui()

  return (
    <ContentSection title={t`Étapes`} titleLevel="h4" inset>
      {
        isCooking
          ? (
              <>
                <KeepAwake />
                <StepChecklist checked={checked} onToggle={onToggle} steps={steps} />
              </>
            )
          : <StepList steps={steps} />
      }
    </ContentSection>
  )
}
