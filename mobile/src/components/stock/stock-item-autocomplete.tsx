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

  /** « Créer « … » » starts an item from the typed text. */
  readonly canCreate?: boolean;

  /** Called instead of typing while offline. */
  readonly onOfflinePress?: () => void;
  readonly onQueryChange?: (query: string) => void;

  /** Known ingredients matching the typed text. */
  readonly suggestions?: StockSuggestion[];
}

/** Starts an item from a known ingredient, or with canCreate from the typed text; offline, a press explains why it does nothing. */
export const StockItemAutocomplete = ({ canCreate = false, isOffline, onOfflinePress, onQueryChange, onStart, suggestions = [] }: StockItemAutocompleteProps) => {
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
          canCreate
            ? (name) => {
                start({ draft: { name, isBasic: false, location: FALLBACK_LOCATION }, hasProposedLocation: false })
              }
            : undefined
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
                location: suggestion.location ?? FALLBACK_LOCATION,
                unitCode: suggestion.unitCode,
              },
              hasProposedLocation: suggestion.location !== undefined,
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
