import { ContentSection, SegmentedControl, Slider, spacing, Tag, Text } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { formatAvoidedIngredient } from '@/account/search-preferences'
import { dietOptions, restrictionOptions } from '@/account/settings'

import { IngredientFilterField } from './ingredient-filter-field'
import { formatMaxMinutes, formatMinRating, MAX_DIFFICULTY, MIN_RATINGS, TOTAL_MINUTES } from './recipe-filters'
import { SeasonFilterField } from './season-filter-field'

import type { ButtonGroupItem } from '@food/design-system'
import type { I18n } from '@lingui/core'

import type { DishTypeLabel, FilterIngredient, RecipeFilters } from './recipe-filters'

type FiltersPanelProps = {
  readonly onChange: (filters: RecipeFilters) => void;
  readonly value: RecipeFilters;

  /** Suggestions for the ingredient typed in « Sans ces ingrédients », filtered by the parent. */
  readonly avoidedOptions?: FilterIngredient[];
  readonly dishTypes?: DishTypeLabel[];
  readonly onAvoidedQueryChange?: (query: string) => void;
  readonly onRequiredQueryChange?: (query: string) => void;

  /** Suggestions for the ingredient typed in « Avec ces ingrédients », filtered by the parent. */
  readonly requiredOptions?: FilterIngredient[];
  readonly testID?: string;
}

const applyLabelOf = (i18n: I18n, count: number) => {
  return i18n._(count === 0 ? msg`Aucune recette` : msg`Afficher ${plural(count, { one: '# recette', other: '# recettes' })}`)
}

/** The actions of the sheet that holds the panel: « Réinitialiser », then « Afficher N recettes » once `count` is known. */
const filtersActions = (i18n: I18n, { count, onApply, onReset }: { count: number | undefined; onApply: () => void; onReset: () => void; }): ButtonGroupItem[] => {
  const applyLabel = count === undefined ? i18n._(msg`Afficher les recettes`) : applyLabelOf(i18n, count)

  return [
    { label: i18n._(msg`Réinitialiser`), onPress: onReset, variant: 'ghost' },
    { disabled: count === 0, label: applyLabel, onPress: onApply },
  ]
}

/** The sections of the Filtres panel, in a sheet that scrolls them; each change goes to `onChange`. */
const FiltersPanel = ({
  testID,
  avoidedOptions,
  dishTypes = [],
  onAvoidedQueryChange,
  onChange,
  onRequiredQueryChange,
  requiredOptions,
  value,
}: FiltersPanelProps) => {
  const { i18n, t } = useLingui()
  const pickedIds = new Set([...value.requiredIngredients, ...value.avoidedIngredients].map(({ id }) => {
    return id
  }))
  const isAnyDuration = value.maxTotalMinutes >= TOTAL_MINUTES.max

  return (
    <View style={styles.container} testID={testID}>
      <ContentSection title={t`Type de plat`}>
        <View style={styles.tags}>
          {
            dishTypes.map(({ code, label }) => {
              return (
                <Tag
                  key={code}
                  onPress={
                    () => {
                      onChange({ ...value, dishTypeCodes: toggled(value.dishTypeCodes, code) })
                    }
                  }
                  selected={value.dishTypeCodes.includes(code)}
                >
                  {label}
                </Tag>
              )
            })
          }
        </View>
      </ContentSection>
      <ContentSection title={t`Régime`}>
        <View style={styles.tags}>
          {
            dietOptions(i18n).map((diet) => {
              return (
                <Tag
                  key={diet.value}
                  onPress={
                    () => {
                      onChange({ ...value, diet: diet.value })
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
        <Text variant="label">
          <Trans>
            {'Restrictions'}
          </Trans>
        </Text>
        <View style={styles.tags}>
          {
            restrictionOptions(i18n).map((restriction) => {
              return (
                <Tag
                  key={restriction.value}
                  onPress={
                    () => {
                      onChange({ ...value, restrictions: toggled(value.restrictions, restriction.value) })
                    }
                  }
                  selected={value.restrictions.includes(restriction.value)}
                >
                  {restriction.label}
                </Tag>
              )
            })
          }
        </View>
      </ContentSection>
      <ContentSection title={t`Saison`}>
        <SeasonFilterField
          onChange={
            (season) => {
              onChange({ ...value, season })
            }
          }
          value={value.season}
        />
      </ContentSection>
      <ContentSection title={t`Temps`}>
        <Slider
          formatValue={
            (minutes) => {
              return t`${minutes} minutes`
            }
          }
          label={t`Temps total`}
          max={TOTAL_MINUTES.max}
          maxLabel={t`${TOTAL_MINUTES.max} min`}
          min={TOTAL_MINUTES.min}
          minLabel={t`${TOTAL_MINUTES.min} min`}
          onChange={
            (maxTotalMinutes) => {
              onChange({ ...value, maxTotalMinutes })
            }
          }
          step={TOTAL_MINUTES.step}
          value={value.maxTotalMinutes}
          valueText={isAnyDuration ? t`Toutes durées` : formatMaxMinutes(i18n, value.maxTotalMinutes)}
        />
      </ContentSection>
      <ContentSection title={t`Ingrédients`}>
        <IngredientFilterField
          chips={
            (name) => {
              return name
            }
          }
          excludedIds={pickedIds}
          helperText={t`Les recettes contiendront tous ces ingrédients.`}
          label={t`Avec ces ingrédients`}
          onChange={
            (requiredIngredients) => {
              onChange({ ...value, requiredIngredients })
            }
          }
          onQueryChange={onRequiredQueryChange}
          options={requiredOptions}
          placeholder={t`Ajouter un ingrédient`}
          tone="include"
          value={value.requiredIngredients}
        />
        <IngredientFilterField
          chips={
            (name) => {
              return formatAvoidedIngredient(i18n, name)
            }
          }
          excludedIds={pickedIds}
          helperText={t`Les recettes n'en contiendront aucun.`}
          label={t`Sans ces ingrédients`}
          onChange={
            (avoidedIngredients) => {
              onChange({ ...value, avoidedIngredients })
            }
          }
          onQueryChange={onAvoidedQueryChange}
          options={avoidedOptions}
          placeholder={t`Ajouter un ingrédient à éviter`}
          tone="exclude"
          value={value.avoidedIngredients}
        />
      </ContentSection>
      <ContentSection title={t`Difficulté`}>
        <SegmentedControl
          accessibilityLabel={t`Difficulté maximale`}
          onChange={
            (difficulty) => {
              onChange({ ...value, maxDifficulty: Number(difficulty) })
            }
          }
          options={
            Array.from({ length: MAX_DIFFICULTY }, (_, index) => {
              return { label: String(index + 1), value: String(index + 1) }
            })
          }
          value={String(value.maxDifficulty)}
        />
        <Text textColor="secondary" variant="bodySmall">
          {
            value.maxDifficulty >= MAX_DIFFICULTY
              ? t`Jusqu'à ${MAX_DIFFICULTY} sur ${MAX_DIFFICULTY} : toutes les difficultés.`
              : t`Jusqu'à ${value.maxDifficulty} sur ${MAX_DIFFICULTY}.`
          }
        </Text>
      </ContentSection>
      <ContentSection title={t`Note`}>
        <View style={styles.tags}>
          <Tag
            onPress={
              () => {
                onChange({ ...value, minRating: undefined })
              }
            }
            selected={value.minRating === undefined}
          >
            {t`Toutes`}
          </Tag>
          {
            MIN_RATINGS.map((rating) => {
              return (
                <Tag
                  key={rating}
                  onPress={
                    () => {
                      onChange({ ...value, minRating: rating })
                    }
                  }
                  selected={value.minRating === rating}
                >
                  {formatMinRating(i18n, rating)}
                </Tag>
              )
            })
          }
        </View>
      </ContentSection>
    </View>
  )
}

const toggled = <Value,>(values: Value[], value: Value) => {
  return values.includes(value)
    ? values.filter((selected) => {
        return selected !== value
      })
    : [...values, value]
}

const styles = StyleSheet.create({
  container: {
    gap: spacing['8'],
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['2'],
  },
})

export { filtersActions, FiltersPanel }
export type { FiltersPanelProps }
