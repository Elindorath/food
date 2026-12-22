import { Autocomplete } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { FALLBACK_LOCATION } from './stock'

import type { PendingStockItem, StockSuggestion } from './stock'

export type StockItemAutocompleteProps = {
  readonly isOffline: boolean;

  /** Called with the item to complete before it is added. */
  readonly onStart: (item: PendingStockItem) => void;

  /** Offers « Créer « … » » for the typed text; `start` starts an item from the ingredient created. */
  readonly onCreateIngredient?: (name: string, start: (suggestion: StockSuggestion) => void) => void;

  /** Called instead of typing while offline. */
  readonly onOfflinePress?: () => void;
  readonly onQueryChange?: (query: string) => void;

  /** Known ingredients matching the typed text. */
  readonly suggestions?: StockSuggestion[];
}

/** Starts an item from a known ingredient, or from one created from the typed text; offline, a press explains why it does nothing. */
export const StockItemAutocomplete = ({ isOffline, onCreateIngredient, onOfflinePress, onQueryChange, onStart, suggestions = [] }: StockItemAutocompleteProps) => {
  const { t } = useLingui()
  const [query, setQuery] = useState('')

  const changeQuery = (value: string) => {
    setQuery(value)
    onQueryChange?.(value)
  }

  const start = (suggestion: StockSuggestion) => {
    changeQuery('')
    onStart({
      ingredientId: suggestion.id,
      draft: {
        name: suggestion.name,
        isBasic: false,
        location: suggestion.location ?? FALLBACK_LOCATION,
        unitCode: suggestion.unitCode,
      },
      hasProposedLocation: suggestion.location !== undefined,
    })
  }

  return (
    <View>
      <Autocomplete
        onChangeText={changeQuery}
        onCreate={
          onCreateIngredient && ((name) => {
            onCreateIngredient(name.trim(), start)
          })
        }
        onSelectOption={
          ({ key }) => {
            const suggestion = suggestions.find(({ id }) => {
              return id === key
            })

            if (suggestion !== undefined) {
              start(suggestion)
            }
          }
        }
        options={
          suggestions.map(({ id, name }) => {
            return { key: id, label: name }
          })
        }
        placeholder={t`Ajouter au stock`}
        value={query}
      />
      {
        isOffline && (
          <Pressable
            accessibilityLabel={t`Ajouter au stock`}
            accessibilityRole="button"
            onPress={onOfflinePress}
            style={StyleSheet.absoluteFill}
          />
        )
      }
    </View>
  )
}
