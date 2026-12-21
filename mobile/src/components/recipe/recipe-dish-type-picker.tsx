import { ContentSection, spacing, Tag, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import type { RecipeFormDishType } from './recipe-form'

export type RecipeDishTypePickerProps = {
  readonly dishTypes: RecipeFormDishType[];
  readonly hasError: boolean;
  readonly onChange: (code: string) => void;

  /** Empty while no dish type is chosen. */
  readonly selectedCode: string;
}

/** The dish type of a recipe, as tags of which one is selected; nothing without dish types. */
export const RecipeDishTypePicker = ({ dishTypes, hasError, onChange, selectedCode }: RecipeDishTypePickerProps) => {
  const { t } = useLingui()

  if (dishTypes.length === 0) {
    return null
  }

  return (
    <ContentSection title={t`Type de plat`}>
      <View style={styles.field}>
        <View style={styles.tags}>
          {
            dishTypes.map(({ code, label }) => {
              return (
                <Tag
                  key={code}
                  onPress={
                    () => {
                      onChange(code)
                    }
                  }
                  selected={code === selectedCode}
                >
                  {label}
                </Tag>
              )
            })
          }
        </View>
        {
          hasError && (
            <Text textColor="error" variant="bodySmall">
              {t`Choisissez un type de plat.`}
            </Text>
          )
        }
      </View>
    </ContentSection>
  )
}

const styles = StyleSheet.create({
  field: {
    gap: spacing['1'],
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['2'],
  },
})
