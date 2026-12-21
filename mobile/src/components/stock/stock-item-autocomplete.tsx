import { Autocomplete } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { defaultLocation } from '@/components/shopping/shopping'

import type { PendingStockItem, StockSuggestion } from './stock'

export type StockItemAutocompleteProps = {
  readonly isOffline: boolean;

  /** Called with the item to complete before it is added. */
  readonly onStart: (item: PendingStockItem) => void;

  /** Called instead of typing while offline. */
  readonly onOfflinePress?: () => void;
  readonly onQueryChange?: (query: string) => void;

  /** Known ingredients matching the typed text. */
  readonly suggestions?: StockSuggestion[];
}

/** Starts an item from a known ingredient or from the typed text; offline, a press explains why it does nothing. */
export const StockItemAutocomplete = ({ isOffline, onOfflinePress, onQueryChange, onStart, suggestions = [] }: StockItemAutocompleteProps) => {
  const { t } = useLingui()
  const [query, setQuery] = useState('')

  const changeQuery = (value: string) => {
    setQuery(value)
    onQueryChange?.(value)
  }

  const start = (item: PendingStockItem) => {
    changeQuery('')
    onStart(item)
  }

  return (
    <View>
      <Autocomplete
        onChangeText={changeQuery}
        onCreate={
          (name) => {
            start({ draft: { name, isBasic: false, location: defaultLocation('other') }, hasProposedLocation: false })
          }
        }
        onSelectOption={
          ({ key }) => {
            const suggestion = suggestions.find(({ id }) => {
              return id === key
            })

            if (suggestion === undefined) {
              return
            }

            start({
              ingredientId: suggestion.id,
              draft: {
                name: suggestion.name,
                isBasic: false,
                location: defaultLocation(suggestion.aisle ?? 'other'),
                unitCode: suggestion.unitCode,
              },
              hasProposedLocation: suggestion.aisle !== undefined,
            })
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
