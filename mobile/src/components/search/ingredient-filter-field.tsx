import { InputChip, TokenField } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { MAX_AVOIDED_INGREDIENTS } from '@/account/search-preferences'

import type { FilterIngredient } from './recipe-filters'

/** Ingredient field whose picks become chips; `options` leave out `excludedIds`. */
export const IngredientFilterField = ({ chips, excludedIds, helperText, label, onChange, onQueryChange, options = [], placeholder, tone, value }: {
  readonly chips: (name: string) => string;
  readonly excludedIds: Set<string>;
  readonly helperText: string;
  readonly label: string;
  readonly onChange: (ingredients: FilterIngredient[]) => void;
  readonly placeholder: string;
  readonly tone: 'exclude' | 'include';
  readonly value: FilterIngredient[];
  readonly onQueryChange?: (text: string) => void;
  readonly options?: FilterIngredient[];
}) => {
  const { t } = useLingui()
  const [query, setQuery] = useState('')
  const isFull = value.length >= MAX_AVOIDED_INGREDIENTS

  return (
    <TokenField
      disabled={isFull}
      helperText={isFull ? t`${MAX_AVOIDED_INGREDIENTS} ingrédients au plus : retirez-en un pour en ajouter un autre.` : helperText}
      label={label}
      onChangeText={
        (text) => {
          setQuery(text)
          onQueryChange?.(text)
        }
      }
      onSelectOption={
        ({ key, label: name }) => {
          onChange([...value, { id: key, name }])
          setQuery('')
          onQueryChange?.('')
        }
      }
      options={
        options
          .filter(({ id }) => {
            return !excludedIds.has(id)
          })
          .map(({ id, name }) => {
            return { key: id, label: name }
          })
      }
      placeholder={placeholder}
      tokens={
        value.map((ingredient) => {
          return (
            <InputChip
              key={ingredient.id}
              onRemove={
                () => {
                  onChange(value.filter(({ id }) => {
                    return id !== ingredient.id
                  }))
                }
              }
              tone={tone}
            >
              {chips(ingredient.name)}
            </InputChip>
          )
        })
      }
      value={query}
    />
  )
}
