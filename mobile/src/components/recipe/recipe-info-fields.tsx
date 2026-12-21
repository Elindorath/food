import { ContentSection, FormField, SegmentedControl, spacing, Stepper, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { formatDifficulty } from '@/utils/formatters'

import type { RecipeFormUpdate, RecipeFormValues } from './recipe-form'

export type RecipeInfoFieldsProps = {
  readonly hasDifficultyError: boolean;
  readonly onChange: RecipeFormUpdate;
  readonly values: RecipeFormValues;
}

const DIFFICULTY_OPTIONS = ['1', '2', '3', '4', '5'].map((value) => {
  return { label: value, value }
})

/** The preparation and cooking times, the servings and the difficulty of a recipe. */
export const RecipeInfoFields = ({ hasDifficultyError, onChange, values }: RecipeInfoFieldsProps) => {
  const { i18n, t } = useLingui()
  const difficultyHint = values.difficulty === ''
    ? t`Obligatoire : de 1 (très facile) à 5 (expert).`
    : formatDifficulty(i18n, Number(values.difficulty))

  return (
    <ContentSection title={t`Infos`}>
      <View style={styles.times}>
        <View style={styles.time}>
          <FormField
            keyboardType="number-pad"
            label={t`Préparation`}
            onChangeText={
              (time) => {
                onChange('preparationTime', time)
              }
            }
            placeholder={t`Ex. 20`}
            suffix={t`min`}
            value={values.preparationTime}
          />
        </View>
        <View style={styles.time}>
          <FormField
            keyboardType="number-pad"
            label={t`Cuisson`}
            onChangeText={
              (time) => {
                onChange('cookingTime', time)
              }
            }
            placeholder={t`Ex. 20`}
            suffix={t`min`}
            value={values.cookingTime}
          />
        </View>
      </View>
      <Stepper
        label={t`Portions`}
        min={1}
        onChange={
          (servings) => {
            onChange('servings', servings)
          }
        }
        value={values.servings}
      />
      <View style={styles.difficulty}>
        <Text variant="label">
          <Trans>
            {'Difficulté'}
          </Trans>
        </Text>
        <SegmentedControl
          accessibilityLabel={t`Difficulté`}
          onChange={
            (difficulty) => {
              onChange('difficulty', difficulty)
            }
          }
          options={DIFFICULTY_OPTIONS}
          value={values.difficulty}
        />
        <Text textColor={hasDifficultyError ? 'error' : 'secondary'} variant="bodySmall">
          {difficultyHint ?? ''}
        </Text>
      </View>
    </ContentSection>
  )
}

const styles = StyleSheet.create({
  difficulty: {
    gap: spacing['2'],
  },
  time: {
    flex: 1,
  },
  times: {
    flexDirection: 'row',
    gap: spacing['3'],
  },
})
