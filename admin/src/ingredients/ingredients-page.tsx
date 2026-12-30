import { listAdminIngredients } from '@/api/gen/clients/listAdminIngredients'
import { keys } from '@/api/keys'
import { usePages } from '@/api/use-pages'
import { labelOf, toOptions, useReferences } from '@/api/use-references'
import { SelectField, TextField } from '@/components/fields'
import { PagedTable } from '@/components/paged-table'
import { useFilters } from '@/routing/use-filters'
import { routeOf } from '@/routing/use-route'
import { formatNumber } from '@/utils/format'
import { useDebounced } from '@/utils/use-debounced'

import { DIET_LABELS, KIND_LABELS, PRESENCE_LABELS, REVIEW_LABELS, toKey, toLabelOptions, UNKNOWN } from './ingredient-labels'

const COLUMNS = ['Nom', 'Type', 'Rayon', 'Régime', 'Gluten', 'Lactose', 'kcal']

const IngredientsPage = () => {
  const filters = useFilters('ingredients')
  const references = useReferences()
  const q = useDebounced(filters.read('q').trim())
  const aisleCode = filters.read('aisleCode')
  const kind = toKey(KIND_LABELS, filters.read('kind'))
  const toReview = toKey(REVIEW_LABELS, filters.read('toReview'))

  const query = usePages([...keys.ingredientLists, { aisleCode, kind, q, toReview }], async (page, signal) => {
    return listAdminIngredients({
      query: { ...page, ...(aisleCode !== '' && { aisleCode }), ...(kind !== undefined && { kind }), ...(q !== '' && { q }), ...(toReview !== undefined && { toReview }) },
      signal,
    }).unwrap()
  })

  const setFilter = (filter: string) => {
    return (value: string) => {
      filters.change(filter, value)
    }
  }

  return (
    <>
      <div className="title">
        <h1>
          {'Ingrédients'}
        </h1>
        <a className="button primary" href={routeOf('ingredients/new')}>
          {'Ajouter un ingrédient'}
        </a>
      </div>
      <div className="filters">
        <TextField inputMode="search" label="Rechercher" onChange={setFilter('q')} placeholder="Nom de l’ingrédient" value={filters.read('q')} />
        <SelectField label="Type" onChange={setFilter('kind')} options={[{ label: 'Tous', value: '' }, ...toLabelOptions(KIND_LABELS)]} value={kind ?? ''} />
        <SelectField label="Rayon" onChange={setFilter('aisleCode')} options={[{ label: 'Tous', value: '' }, ...toOptions(references?.aisles)]} value={aisleCode} />
        <SelectField label="À compléter" onChange={setFilter('toReview')} options={[{ label: 'Tout afficher', value: '' }, ...toLabelOptions(REVIEW_LABELS)]} value={toReview ?? ''} />
      </div>
      <PagedTable
        columns={COLUMNS}
        emptyText="Aucun ingrédient ne correspond."
        query={query}
        renderRow={
          (ingredient) => {
            return (
              <tr key={ingredient.id}>
                <td>
                  <a href={routeOf(`ingredients/${ingredient.id}`)}>
                    {ingredient.name}
                  </a>
                  {
                    ingredient.curatedAt !== null && (
                      <span className="badge">
                        {'Corrigé'}
                      </span>
                    )
                  }
                </td>
                <td>
                  {ingredient.kind === null ? '—' : KIND_LABELS[ingredient.kind]}
                </td>
                <td>
                  {labelOf(references?.aisles, ingredient.defaultAisleCode)}
                </td>
                <td>
                  {ingredient.diet === null ? UNKNOWN : DIET_LABELS[ingredient.diet]}
                </td>
                <td>
                  {PRESENCE_LABELS[ingredient.allergens.GLUTEN]}
                </td>
                <td>
                  {PRESENCE_LABELS[ingredient.allergens.LACTOSE]}
                </td>
                <td className="number">
                  {formatNumber(ingredient.kcal)}
                </td>
              </tr>
            )
          }
        }
      />
    </>
  )
}

export { IngredientsPage }
