import { BottomSheet, Input, Select, SelectableItem, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { labelOf } from '@/account/settings'
import { ChoiceList } from '@/components/choice-list'
import { formatUnit, unitOptions } from '@/components/recipe/recipe-form'
import { useSteps } from '@/hooks/use-steps'

import { initialValues, isComplete, measureCaption, MEASURES, toggleMeasure, unitsOf } from './new-ingredient'

import type { Option } from '@/account/settings'

import type { CompleteIngredientValues, Measure, MeasuredUnit, NewIngredientValues } from './new-ingredient'

export type NewIngredientSheetProps = {
  readonly aisles: Array<Option<string>>;

  /** The typed text the name starts from. */
  readonly name: string;
  readonly onCreate: (values: CompleteIngredientValues) => void;
  readonly onDismiss: () => void;
  readonly units: MeasuredUnit[];
  readonly visible: boolean;
  readonly bottomInset?: number;

  /** Why the last creation failed; the sheet stays open. */
  readonly error?: string;
  readonly isCreating?: boolean;
  readonly topInset?: number;
}

type NewIngredientFieldsProps = Pick<NewIngredientSheetProps, 'aisles' | 'error' | 'units'> & {
  readonly onChange: (values: NewIngredientValues) => void;
  readonly onOpen: (step: 'aisle' | 'unit') => void;
  readonly values: NewIngredientValues;
}

type Step = 'aisle' | 'ingredient' | 'unit'

/** « Nouvel ingrédient »: name, aisle, measures and default unit; the aisle and unit options open in the same sheet. */
export const NewIngredientSheet = ({ name, aisles, bottomInset, error, isCreating = false, onCreate, onDismiss, topInset, units, visible }: NewIngredientSheetProps) => {
  const { t } = useLingui()
  const { back, goTo, step } = useSteps<Step>('ingredient')
  const [values, setValues] = useState(() => {
    return initialValues(name)
  })

  const close = () => {
    back()
    onDismiss()
  }

  const titles: { [Key in Step]: string } = {
    aisle: t`Rayon`,
    ingredient: t`Nouvel ingrédient`,
    unit: t`Unité par défaut`,
  }

  return (
    <BottomSheet
      actions={
        step === 'ingredient'
          ? [
              { label: t`Annuler`, onPress: close },
              {
                disabled: isCreating || !isComplete(values),
                label: t`Créer`,
                onPress: () => {
                  if (isComplete(values)) {
                    onCreate(values)
                  }
                },
              },
            ]
          : undefined
      }
      bottomInset={bottomInset}
      onBack={step === 'ingredient' ? undefined : back}
      onDismiss={close}
      testID="new-ingredient-sheet"
      title={titles[step]}
      topInset={topInset}
      visible={visible}
    >
      {
        step === 'ingredient'
          ? <NewIngredientFields aisles={aisles} error={error} onChange={setValues} onOpen={goTo} units={units} values={values} />
          : (
              <ChoiceList
                onSelect={
                  (code) => {
                    setValues(step === 'aisle' ? { ...values, aisleCode: code } : { ...values, unitCode: code })
                    back()
                  }
                }
                options={step === 'aisle' ? aisles : unitOptions(unitsOf(units, values.measures), values.unitCode)}
                selected={step === 'aisle' ? values.aisleCode : values.unitCode}
              />
            )
      }
    </BottomSheet>
  )
}

const NewIngredientFields = ({ aisles, error, onChange, onOpen, units, values }: NewIngredientFieldsProps) => {
  const { t } = useLingui()
  const measureLabels: { [Key in Measure]: string } = {
    COUNT: t`À la pièce`,
    MASS: t`Au poids`,
    VOLUME: t`Au volume`,
  }
  const unit = units.find(({ code }) => {
    return code === values.unitCode
  })

  return (
    <View style={styles.fields}>
      <Input
        label={t`Nom`}
        onChangeText={
          (text) => {
            onChange({ ...values, name: text })
          }
        }
        value={values.name}
      />
      <Select
        label={t`Rayon`}
        onPress={
          () => {
            onOpen('aisle')
          }
        }
        value={labelOf(aisles, values.aisleCode)}
      />
      <View style={styles.measures}>
        <Text textColor="secondary" variant="label">
          {t`Se mesure`}
        </Text>
        {
          MEASURES.map((measure) => {
            return (
              <SelectableItem
                caption={measureCaption(units, measure)}
                checked={values.measures.includes(measure)}
                key={measure}
                onChange={
                  () => {
                    onChange(toggleMeasure(values, units, measure))
                  }
                }
              >
                {measureLabels[measure]}
              </SelectableItem>
            )
          })
        }
      </View>
      <Select
        disabled={values.measures.length === 0}
        helperText={t`Proposée en premier quand on ajoute cet ingrédient.`}
        label={t`Unité par défaut`}
        onPress={
          () => {
            onOpen('unit')
          }
        }
        value={formatUnit(unit)}
      />
      {
        error !== undefined && (
          <Text textColor="error" variant="bodySmall">
            {error}
          </Text>
        )
      }
    </View>
  )
}

const styles = StyleSheet.create({
  fields: {
    gap: spacing['4'],
  },
  measures: {
    gap: spacing['1'],
  },
})
