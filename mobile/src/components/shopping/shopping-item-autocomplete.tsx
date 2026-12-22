import { Autocomplete } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

type IngredientSuggestion = {
  id: string;
  name: string;
}

type ShoppingItemAutocompleteProps = {
  readonly onAddIngredient?: (id: string) => void;

  /** Offers « Créer « … » » for the typed text; `add` puts the ingredient created in the list. */
  readonly onCreateIngredient?: (name: string, add: (ingredientId: string) => void) => void;
  readonly onQueryChange?: (query: string) => void;

  /** Known ingredients matching the typed text. */
  readonly suggestions?: IngredientSuggestion[];
}

/** Adds a known ingredient to the list, or, with onCreateIngredient, one created from the typed text. */
const ShoppingItemAutocomplete = ({ onAddIngredient, onCreateIngredient, onQueryChange, suggestions = [] }: ShoppingItemAutocompleteProps) => {
  const { t } = useLingui()
  const [query, setQuery] = useState('')

  const changeQuery = (value: string) => {
    setQuery(value)
    onQueryChange?.(value)
  }

  return (
    <Autocomplete
      onChangeText={changeQuery}
      onCreate={
        onCreateIngredient && ((name) => {
          onCreateIngredient(name.trim(), (ingredientId) => {
            onAddIngredient?.(ingredientId)
          })
          changeQuery('')
        })
      }
      onSelectOption={
        ({ key }) => {
          onAddIngredient?.(key)
          changeQuery('')
        }
      }
      options={
        suggestions.map(({ id, name }) => {
          return { key: id, label: name }
        })
      }
      placeholder={t`Ajouter un article`}
      value={query}
    />
  )
}

export { ShoppingItemAutocomplete }
export type { IngredientSuggestion, ShoppingItemAutocompleteProps }
