import { FormField } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'

import { PhotoPicker } from './photo-picker'
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from './recipe-form'

import type { LayoutChangeEvent } from 'react-native'

import type { RecipeFormPhoto, RecipeFormUpdate, RecipeFormValues } from './recipe-form'

export type RecipeMainFieldsProps = {
  readonly hasTitleError: boolean;
  readonly onChange: RecipeFormUpdate;
  readonly values: RecipeFormValues;

  /** Asks for a photo; `setPhoto` puts the one picked in the form. Without it, the form has no photo. */
  readonly onPickPhoto?: (setPhoto: (photo: RecipeFormPhoto) => void) => void;
  readonly onTitleLayout?: (event: LayoutChangeEvent) => void;
}

/** The photo, the name and the description of a recipe. */
export const RecipeMainFields = ({ hasTitleError, onChange, onPickPhoto, onTitleLayout, values }: RecipeMainFieldsProps) => {
  const { t } = useLingui()

  return (
    <>
      {
        onPickPhoto !== undefined && (
          <PhotoPicker
            imageUrl={values.photo?.uri}
            onPick={
              () => {
                onPickPhoto((photo) => {
                  onChange('photo', photo)
                })
              }
            }
            onRemove={
              () => {
                onChange('photo', undefined)
              }
            }
          />
        )
      }
      <View onLayout={onTitleLayout}>
        <FormField
          error={hasTitleError ? t`Indiquez le nom de la recette.` : undefined}
          label={t`Nom de la recette`}
          maxLength={MAX_TITLE_LENGTH}
          onChangeText={
            (title) => {
              onChange('title', title)
            }
          }
          placeholder={t`Ex. Cookies aux pépites de chocolat`}
          value={values.title}
          required
        />
      </View>
      <FormField
        label={t`Description`}
        maxLength={MAX_DESCRIPTION_LENGTH}
        onChangeText={
          (description) => {
            onChange('description', description)
          }
        }
        placeholder={t`Quelques mots pour donner envie`}
        value={values.description}
        multiline
      />
    </>
  )
}
