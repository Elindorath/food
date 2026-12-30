import { queryOptions, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { listIngredients } from '@/api/gen/clients/listIngredients'
import { keys } from '@/api/keys'
import { TextField } from '@/components/fields'
import { Notice } from '@/components/notice'
import { messageOf } from '@/utils/message-of'
import { useDebounced } from '@/utils/use-debounced'

import type { Ingredient } from '@/api/gen/types/Ingredient'

const MIN_LENGTH = 2
const SUGGESTION_COUNT = 8

type IngredientSearchProperties = {
  /** The ingredients the recipe already has: it takes each one once. */
  readonly excludedIds: ReadonlySet<string>;
  readonly onSelect: (ingredient: Ingredient) => void;
}

const IngredientSearch = ({ excludedIds, onSelect }: IngredientSearchProperties) => {
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())
  const query = useQuery(suggestionsQueryOptions(q))
  const suggestions = (text.trim() === q ? query.data?.items : undefined)?.filter(({ id }) => {
    return !excludedIds.has(id)
  })

  return (
    <div>
      <TextField inputMode="search" label="Ajouter un ingrédient" onChange={setText} placeholder="Nom de l’ingrédient" value={text} />
      {
        query.error !== null && (
          <Notice tone="error">
            {messageOf(query.error)}
          </Notice>
        )
      }
      {
        suggestions?.length === 0 && (
          <p className="hint">
            {'Aucun autre ingrédient ne correspond.'}
          </p>
        )
      }
      <ul className="suggestions">
        {
          suggestions?.map((ingredient) => {
            return (
              <li key={ingredient.id}>
                <button
                  className="button"
                  onClick={
                    () => {
                      onSelect(ingredient)
                      setText('')
                    }
                  }
                  type="button"
                >
                  {`+ ${ingredient.name}`}
                </button>
              </li>
            )
          })
        }
      </ul>
    </div>
  )
}

const suggestionsQueryOptions = (q: string) => {
  return queryOptions({
    enabled: q.length >= MIN_LENGTH,
    queryKey: [...keys.ingredients, 'search', q],
    queryFn: async ({ signal }) => {
      return listIngredients({ query: { limit: SUGGESTION_COUNT, q }, signal }).unwrap()
    },
  })
}

export { IngredientSearch }
