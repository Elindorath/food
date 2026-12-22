import { Dialog, Header, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { RecipeFormFields } from '@/components/recipe/recipe-form-fields'
import { RecipeFormFooter } from '@/components/recipe/recipe-form-footer'
import { useRecipeForm } from '@/components/recipe/use-recipe-form'
import { useSectionScroll } from '@/hooks/use-section-scroll'

import type { IngredientOption, RecipeFormData, RecipeFormDishType, RecipeFormSection, UnitOption } from '@/components/recipe/recipe-form'
import type { RecipeFormFieldsProps } from '@/components/recipe/recipe-form-fields'

type RecipeFormScreenProps = {

  readonly dishTypes?: RecipeFormDishType[];

  /** Suggestions for the typed ingredient name, filtered by the parent. */
  readonly ingredientOptions?: IngredientOption[];

  /** Values of the recipe being edited; a new recipe starts empty. */
  readonly initialValues?: RecipeFormData;

  readonly isSubmitting?: boolean;

  /** Called directly when nothing changed, after confirmation otherwise. */
  readonly onClose?: () => void;

  /** Offers « Créer » for a name without suggestion; `add` puts the ingredient created in the form. */
  readonly onCreateIngredient?: NonNullable<RecipeFormFieldsProps['onCreateIngredient']>;
  readonly onIngredientQueryChange?: (query: string) => void;

  /** Resolves with the picked photo, or undefined when cancelled. Without it, the form has no photo. */
  readonly onPickPhoto?: () => Promise<string | undefined>;
  readonly onSubmit?: (formData: RecipeFormData) => void;

  /** Why the last submit failed, shown until the fields have errors to fix. */
  readonly submitError?: string;
  readonly testID?: string;
  readonly units?: UnitOption[];
}

const RecipeFormScreen = ({
  testID,
  dishTypes = [],
  ingredientOptions = [],
  initialValues,
  isSubmitting = false,
  onClose,
  onCreateIngredient,
  onIngredientQueryChange,
  onPickPhoto,
  onSubmit,
  submitError,
  units = [],
}: RecipeFormScreenProps) => {
  const insets = useSafeAreaInsets()
  const { t } = useLingui()
  const form = useRecipeForm(initialValues)
  const sectionScroll = useSectionScroll<RecipeFormSection>(spacing['4'])
  const [isConfirmingClose, setIsConfirmingClose] = useState(false)

  const handleClose = () => {
    if (form.hasChanged) {
      setIsConfirmingClose(true)
    } else {
      onClose?.()
    }
  }

  return (
    <View style={styles.screen(insets.top)} testID={testID}>
      <Header
        leftActions={[{ icon: 'x', label: t`Fermer`, onPress: handleClose }]}
        title={initialValues === undefined ? t`Nouvelle recette` : t`Modifier la recette`}
      />
      <RecipeFormFields
        bottomInset={insets.bottom}
        dishTypes={dishTypes}
        errors={form.errors}
        ingredientOptions={ingredientOptions}
        onChange={form.update}
        onCreateIngredient={onCreateIngredient}
        onIngredientQueryChange={onIngredientQueryChange}
        onPickPhoto={onPickPhoto}
        scrollRef={sectionScroll.scrollRef}
        topInset={insets.top}
        trackOffset={sectionScroll.trackOffset}
        units={units}
        values={form.values}
      />
      <RecipeFormFooter
        bottomInset={insets.bottom}
        errorCount={form.errorCount}
        isSubmitting={isSubmitting}
        onShowFirstError={
          () => {
            sectionScroll.scrollTo(form.firstErrorSection)
          }
        }
        onSubmit={
          () => {
            form.submit(onSubmit)
          }
        }
        submitError={submitError}
      />
      <Dialog
        actions={
          [
            { label: t`Continuer`, variant: 'secondary', onPress: () => {
              setIsConfirmingClose(false)
            } },
            {
              label: t`Abandonner`,
              variant: 'destructive',
              onPress: () => {
                setIsConfirmingClose(false)
                onClose?.()
              },
            },
          ]
        }
        message={t`Les changements apportés à cette recette ne seront pas enregistrés.`}
        onDismiss={
          () => {
            setIsConfirmingClose(false)
          }
        }
        title={t`Abandonner les modifications ?`}
        visible={isConfirmingClose}
      />
    </View>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    screen: (topInset: number) => {
      return {
        backgroundColor: theme.colors.background.default,
        flex: 1,
        paddingTop: topInset,
      }
    },
  }
})

export { RecipeFormScreen }
export type { RecipeFormScreenProps }
