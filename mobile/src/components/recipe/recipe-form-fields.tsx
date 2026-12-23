import { spacing } from '@food/design-system'
import { View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { StyleSheet } from 'react-native-unistyles'

import { RecipeDishTypePicker } from './recipe-dish-type-picker'
import { RecipeInfoFields } from './recipe-info-fields'
import { RecipeIngredientFields } from './recipe-ingredient-fields'
import { RecipeMainFields } from './recipe-main-fields'
import { RecipeStepFields } from './recipe-step-fields'

import type { RefObject } from 'react'
import type { LayoutChangeEvent } from 'react-native'
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller'

import type {
  IngredientOption,
  RecipeFormDishType,
  RecipeFormErrors,
  RecipeFormSection,
  RecipeFormUpdate,
  RecipeFormValues,
  UnitOption,
} from './recipe-form'
import type { RecipeIngredientFieldsProps } from './recipe-ingredient-fields'
import type { RecipeMainFieldsProps } from './recipe-main-fields'

export type RecipeFormFieldsProps = {
  readonly dishTypes: RecipeFormDishType[];

  /** Errors to show: none until a submit was tried. */
  readonly errors: RecipeFormErrors;

  /** Suggestions for the typed ingredient name, filtered by the parent. */
  readonly ingredientOptions: IngredientOption[];

  readonly onChange: RecipeFormUpdate;
  readonly scrollRef: RefObject<KeyboardAwareScrollViewRef | null>;
  readonly trackOffset: (section: RecipeFormSection) => (event: LayoutChangeEvent) => void;
  readonly units: UnitOption[];
  readonly values: RecipeFormValues;
  readonly bottomInset?: number;
  readonly onCreateIngredient?: NonNullable<RecipeIngredientFieldsProps['onCreateIngredient']>;
  readonly onIngredientQueryChange?: (query: string) => void;

  /** Asks for a photo to put in the form. Without it, the form has no photo. */
  readonly onPickPhoto?: NonNullable<RecipeMainFieldsProps['onPickPhoto']>;
  readonly topInset?: number;
}

/** The sections of the recipe form, in a scroll view that keeps the focused field above the keyboard. */
export const RecipeFormFields = ({
  bottomInset,
  dishTypes,
  errors,
  ingredientOptions,
  onChange,
  onCreateIngredient,
  onIngredientQueryChange,
  onPickPhoto,
  scrollRef,
  topInset,
  trackOffset,
  units,
  values,
}: RecipeFormFieldsProps) => {
  return (
    <KeyboardAwareScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      style={styles.scroll}
    >
      <RecipeMainFields
        hasTitleError={errors.title}
        onChange={onChange}
        onPickPhoto={onPickPhoto}
        onTitleLayout={trackOffset('title')}
        values={values}
      />
      <View onLayout={trackOffset('infos')}>
        <RecipeInfoFields hasDifficultyError={errors.difficulty} onChange={onChange} values={values} />
      </View>
      <View onLayout={trackOffset('dishType')}>
        <RecipeDishTypePicker
          dishTypes={dishTypes}
          hasError={errors.dishType}
          onChange={
            (code) => {
              onChange('dishTypeCode', code)
            }
          }
          selectedCode={values.dishTypeCode}
        />
      </View>
      <View onLayout={trackOffset('ingredients')}>
        <RecipeIngredientFields
          bottomInset={bottomInset}
          ingredients={values.ingredients}
          onChange={
            (ingredients) => {
              onChange('ingredients', ingredients)
            }
          }
          onCreateIngredient={onCreateIngredient}
          onQueryChange={onIngredientQueryChange}
          options={ingredientOptions}
          quantityErrors={errors.quantities}
          topInset={topInset}
          unitErrors={errors.units}
          units={units}
        />
      </View>
      <RecipeStepFields
        onChange={
          (steps) => {
            onChange('steps', steps)
          }
        }
        steps={values.steps}
      />
    </KeyboardAwareScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    gap: spacing['6'],
    padding: spacing['4'],
    paddingBottom: spacing['8'],
  },
  scroll: {
    flex: 1,
  },
})
