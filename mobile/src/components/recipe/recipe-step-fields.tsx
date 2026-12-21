import { Button, ContentSection } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { createEmptyStep } from './recipe-form'
import { StepInputRow } from './step-input-row'

import type { RecipeFormValues } from './recipe-form'

export type RecipeStepFieldsProps = {
  readonly onChange: (steps: FormStep[]) => void;
  readonly steps: FormStep[];
}

type FormStep = RecipeFormValues['steps'][number]

/** The steps of a recipe, to edit, move or remove, and the button that adds one. */
export const RecipeStepFields = ({ onChange, steps }: RecipeStepFieldsProps) => {
  const { t } = useLingui()

  const updateStep = (index: number, patch: Partial<FormStep>) => {
    onChange(steps.map((step, position) => {
      return position === index ? { ...step, ...patch } : step
    }))
  }

  return (
    <ContentSection title={t`Étapes`}>
      {
        steps.map((step, index) => {
          return (
            <StepInputRow
              duration={step.duration}
              instruction={step.instruction}
              key={step.key}
              onDurationChange={
                (duration) => {
                  updateStep(index, { duration })
                }
              }
              onInstructionChange={
                (instruction) => {
                  updateStep(index, { instruction })
                }
              }
              onMove={
                (offset) => {
                  onChange(move(steps, index, index + offset))
                }
              }
              onRemove={
                () => {
                  onChange(steps.filter((_, position) => {
                    return position !== index
                  }))
                }
              }
              position={index + 1}
              stepCount={steps.length}
            />
          )
        })
      }
      <View style={styles.addStep}>
        <Button
          onPress={
            () => {
              onChange([...steps, createEmptyStep()])
            }
          }
          variant="ghost"
        >
          <Trans>
            {'+ Ajouter une étape'}
          </Trans>
        </Button>
      </View>
    </ContentSection>
  )
}

const move = <Item,>(items: Item[], from: number, to: number) => {
  const moved = [...items]
  const [item] = moved.splice(from, 1)

  moved.splice(to, 0, item)

  return moved
}

const styles = StyleSheet.create({
  addStep: {
    alignSelf: 'flex-start',
  },
})
