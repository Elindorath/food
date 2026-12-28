import { ContentSection, InputChip, ScreenLayout, spacing, Stepper, Tag, Text, TokenField } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { formatAvoidedIngredient, MAX_AVOIDED_INGREDIENTS } from '@/account/search-preferences'
import { dietOptions, restrictionOptions, seasonPreferenceOptions } from '@/account/settings'
import { seasonCaption } from '@/components/search/season-filter'

import type { AvoidedIngredient, Option, Settings } from '@/account/settings'

type FoodPreferences = Pick<Settings, 'avoidedIngredients' | 'climateZoneCode' | 'defaultServings' | 'diet' | 'restrictions' | 'seasonPreference'>

type FoodPreferencesScreenProps = {
  readonly onChange: (patch: Partial<FoodPreferences>) => void;
  readonly value: FoodPreferences;

  /** The climate zones to choose from; none until read. */
  readonly climateZones?: Array<Option<string>>;

  /** Suggestions for the typed ingredient name, filtered by the parent. */
  readonly ingredientOptions?: AvoidedIngredient[];
  readonly onBack?: () => void;
  readonly onIngredientQueryChange?: (query: string) => void;
  readonly testID?: string;
}

const FoodPreferencesScreen = ({
  testID,
  climateZones = [],
  ingredientOptions = [],
  onBack,
  onChange,
  onIngredientQueryChange,
  value,
}: FoodPreferencesScreenProps) => {
  const insets = useSafeAreaInsets()
  const { i18n, t } = useLingui()
  const [ingredientQuery, setIngredientQuery] = useState('')

  const avoidedIds = new Set(value.avoidedIngredients.map(({ id }) => {
    return id
  }))
  const isAvoidedFull = value.avoidedIngredients.length >= MAX_AVOIDED_INGREDIENTS

  return (
    <ScreenLayout
      bottomInset={insets.bottom}
      header={
        {
          leftActions: onBack === undefined ? [] : [{ icon: 'chevronLeft', label: t`Retour`, onPress: onBack }],
          title: t`Préférences culinaires`,
        }
      }
      testID={testID}
      topInset={insets.top}
    >
      <Text textColor="secondary" variant="bodySmall">
        <Trans>
          {'Elles s’appliquent d’office dans la recherche et le planning. Vous pouvez les retirer le temps d’une recherche.'}
        </Trans>
      </Text>
      <ContentSection title={t`Régime`}>
        <View style={styles.tags}>
          {
            dietOptions(i18n).map((diet) => {
              return (
                <Tag
                  key={diet.value}
                  onPress={
                    () => {
                      onChange({ diet: diet.value })
                    }
                  }
                  selected={diet.value === value.diet}
                >
                  {diet.label}
                </Tag>
              )
            })
          }
        </View>
        <Text textColor="secondary" variant="bodySmall">
          <Trans>
            {'Végétarien inclut les recettes végétaliennes, pescétarien les recettes végétariennes.'}
          </Trans>
        </Text>
      </ContentSection>
      <ContentSection title={t`Restrictions`}>
        <View style={styles.tags}>
          {
            restrictionOptions(i18n).map((restriction) => {
              const isSelected = value.restrictions.includes(restriction.value)

              return (
                <Tag
                  key={restriction.value}
                  onPress={
                    () => {
                      onChange({
                        restrictions: isSelected
                          ? value.restrictions.filter((selected) => {
                              return selected !== restriction.value
                            })
                          : [...value.restrictions, restriction.value],
                      })
                    }
                  }
                  selected={isSelected}
                >
                  {restriction.label}
                </Tag>
              )
            })
          }
        </View>
      </ContentSection>
      <ContentSection title={t`Plats de saison`}>
        <View style={styles.tags}>
          {
            seasonPreferenceOptions(i18n).map((preference) => {
              return (
                <Tag
                  key={preference.value}
                  onPress={
                    () => {
                      onChange({ seasonPreference: preference.value })
                    }
                  }
                  selected={preference.value === value.seasonPreference}
                >
                  {preference.label}
                </Tag>
              )
            })
          }
        </View>
        <Text textColor="secondary" variant="bodySmall">
          {seasonCaption(i18n, value.seasonPreference)}
        </Text>
      </ContentSection>
      {
        climateZones.length > 0 && (
          <ContentSection title={t`Zone climatique`}>
            <View style={styles.tags}>
              {
                climateZones.map((zone) => {
                  return (
                    <Tag
                      key={zone.value}
                      onPress={
                        () => {
                          onChange({ climateZoneCode: zone.value })
                        }
                      }
                      selected={zone.value === value.climateZoneCode}
                    >
                      {zone.label}
                    </Tag>
                  )
                })
              }
            </View>
            <Text textColor="secondary" variant="bodySmall">
              <Trans>
                {'Elle fixe les mois de saison des ingrédients.'}
              </Trans>
            </Text>
          </ContentSection>
        )
      }
      <ContentSection title={t`Ingrédients à éviter`}>
        <TokenField
          disabled={isAvoidedFull}
          helperText={
            isAvoidedFull
              ? t`${MAX_AVOIDED_INGREDIENTS} ingrédients au plus : retirez-en un pour en ajouter un autre.`
              : t`Exclus des recherches, signalés sur les recettes.`
          }
          onChangeText={
            (query) => {
              setIngredientQuery(query)
              onIngredientQueryChange?.(query)
            }
          }
          onSelectOption={
            ({ key, label }) => {
              onChange({ avoidedIngredients: [...value.avoidedIngredients, { id: key, name: label }] })
              setIngredientQuery('')
            }
          }
          options={
            ingredientOptions
              .filter(({ id }) => {
                return !avoidedIds.has(id)
              })
              .map(({ id, name }) => {
                return { key: id, label: name }
              })
          }
          placeholder={t`Ajouter un ingrédient à éviter`}
          tokens={
            value.avoidedIngredients.map((ingredient) => {
              return (
                <InputChip
                  key={ingredient.id}
                  onRemove={
                    () => {
                      onChange({ avoidedIngredients: value.avoidedIngredients.filter(({ id }) => {
                        return id !== ingredient.id
                      }) })
                    }
                  }
                  tone="exclude"
                >
                  {formatAvoidedIngredient(i18n, ingredient.name)}
                </InputChip>
              )
            })
          }
          value={ingredientQuery}
        />
      </ContentSection>
      <ContentSection title={t`Portions par défaut`}>
        <Stepper
          min={1}
          onChange={
            (defaultServings) => {
              onChange({ defaultServings })
            }
          }
          suffix={t`pers.`}
          value={value.defaultServings}
        />
        <Text textColor="secondary" variant="bodySmall">
          <Trans>
            {'Proposées quand vous planifiez une recette.'}
          </Trans>
        </Text>
      </ContentSection>
    </ScreenLayout>
  )
}

const styles = StyleSheet.create({
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['2'],
  },
})

export { FoodPreferencesScreen }
export type { FoodPreferences, FoodPreferencesScreenProps }
