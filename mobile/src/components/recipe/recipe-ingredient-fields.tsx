import { Autocomplete, ContentSection } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { generateId } from '@/services/api/generate-id'

import { IngredientInputRow } from './ingredient-input-row'
import { formatUnit } from './recipe-form'
import { UnitSheet } from './unit-sheet'

import type { Except } from 'type-fest'

import type { IngredientOption, RecipeFormValues, UnitOption } from './recipe-form'

export type RecipeIngredientFieldsProps = {
  readonly canCreateIngredient: boolean;
  readonly ingredients: FormIngredient[];
  readonly onChange: (ingredients: FormIngredient[]) => void;

  /** Suggestions for the typed ingredient name, filtered by the parent. */
  readonly options: IngredientOption[];

  /** Positions of the ingredients without a positive quantity. */
  readonly quantityErrors: number[];

  /** Positions of the ingredients without a unit. */
  readonly unitErrors: number[];
  readonly units: UnitOption[];
  readonly bottomInset?: number;
  readonly onQueryChange?: (query: string) => void;
  readonly topInset?: number;
}

type FormIngredient = RecipeFormValues['ingredients'][number]

/** The ingredients of a recipe with their quantity and unit, and the field that adds one. */
export const RecipeIngredientFields = ({
  bottomInset,
  canCreateIngredient,
  ingredients,
  onChange,
  onQueryChange,
  options,
  quantityErrors,
  topInset,
  unitErrors,
  units,
}: RecipeIngredientFieldsProps) => {
  const { t } = useLingui()
  const [query, setQuery] = useState('')
  const [unitSheetIndex, setUnitSheetIndex] = useState<number>()
  const unitSheetIngredient = unitSheetIndex === undefined ? undefined : ingredients[unitSheetIndex]

  const updateIngredient = (index: number, patch: Partial<FormIngredient>) => {
    onChange(ingredients.map((ingredient, position) => {
      return position === index ? { ...ingredient, ...patch } : ingredient
    }))
  }

  const addIngredient = (ingredient: Except<FormIngredient, 'key'>) => {
    onChange([...ingredients, { ...ingredient, key: generateId() }])
    setQuery('')
  }

  return (
    <ContentSection title={t`Ingrédients`}>
      {
        ingredients.map((ingredient, index) => {
          return (
            <IngredientInputRow
              hasQuantityError={quantityErrors.includes(index)}
              hasUnitError={unitErrors.includes(index)}
              isUnitOpen={unitSheetIndex === index}
              key={ingredient.key}
              name={ingredient.name}
              onQuantityChange={
                (quantity) => {
                  updateIngredient(index, { quantity })
                }
              }
              onRemove={
                () => {
                  onChange(ingredients.filter((_, position) => {
                    return position !== index
                  }))
                }
              }
              onUnitPress={
                () => {
                  setUnitSheetIndex(index)
                }
              }
              quantity={ingredient.quantity}
              unit={
                formatUnit(units.find((unit) => {
                  return unit.code === ingredient.unitCode
                }))
              }
            />
          )
        })
      }
      <Autocomplete
        onChangeText={
          (text) => {
            setQuery(text)
            onQueryChange?.(text)
          }
        }
        onCreate={
          canCreateIngredient
            ? (name) => {
                addIngredient({ name: name.trim(), quantity: '', unitCode: '' })
              }
            : undefined
        }
        onSelectOption={
          ({ key }) => {
            const option = options.find(({ id }) => {
              return id === key
            })

            if (option !== undefined) {
              addIngredient({ ingredientId: option.id, name: option.name, quantity: '', unitCode: option.defaultUnitCode ?? '' })
            }
          }
        }
        options={
          options.map((option) => {
            return { key: option.id, label: option.name }
          })
        }
        placeholder={t`Ajouter un ingrédient`}
        value={query}
      />
      <UnitSheet
        bottomInset={bottomInset}
        ingredientName={unitSheetIngredient?.name ?? ''}
        onDismiss={
          () => {
            setUnitSheetIndex(undefined)
          }
        }
        onSelect={
          (unitCode) => {
            if (unitSheetIndex !== undefined) {
              updateIngredient(unitSheetIndex, { unitCode })
            }

            setUnitSheetIndex(undefined)
          }
        }
        selectedCode={unitSheetIngredient?.unitCode}
        topInset={topInset}
        units={units}
        visible={unitSheetIngredient !== undefined}
      />
    </ContentSection>
  )
}
