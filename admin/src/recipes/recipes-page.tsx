import { listAdminRecipes } from '@/api/gen/clients/listAdminRecipes'
import { keys } from '@/api/keys'
import { usePages } from '@/api/use-pages'
import { labelOf, useReferences } from '@/api/use-references'
import { TextField } from '@/components/fields'
import { PagedTable } from '@/components/paged-table'
import { useFilters } from '@/routing/use-filters'
import { routeOf } from '@/routing/use-route'
import { formatDate, formatNumber } from '@/utils/format'
import { useDebounced } from '@/utils/use-debounced'

const RecipesPage = () => {
  const filters = useFilters('recipes')
  const references = useReferences()
  const q = useDebounced(filters.read('q').trim())
  const authorId = filters.read('authorId')

  const query = usePages([...keys.recipeLists, { authorId, q }], async (page, signal) => {
    return listAdminRecipes({ query: { ...page, ...(authorId !== '' && { authorId }), ...(q !== '' && { q }) }, signal }).unwrap()
  })

  return (
    <>
      <h1>
        {'Recettes'}
      </h1>
      <div className="filters">
        <TextField
          inputMode="search"
          label="Rechercher"
          onChange={
            (value) => {
              filters.change('q', value)
            }
          }
          placeholder="Titre de la recette"
          value={filters.read('q')}
        />
        {
          authorId !== '' && (
            <button
              className="button"
              onClick={
                () => {
                  filters.change('authorId', '')
                }
              }
              type="button"
            >
              {'Un seul auteur affiché : tout afficher'}
            </button>
          )
        }
      </div>
      <PagedTable
        columns={['Titre', 'Type de plat', 'Auteur', 'Créée le', 'Note']}
        emptyText="Aucune recette ne correspond."
        query={query}
        renderRow={
          (recipe) => {
            return (
              <tr key={recipe.id}>
                <td>
                  <a href={routeOf(`recipes/${recipe.id}`)}>
                    {recipe.title}
                  </a>
                </td>
                <td>
                  {labelOf(references?.dishTypes, recipe.dishTypeCode)}
                </td>
                <td>
                  <a href={routeOf('recipes', new URLSearchParams({ authorId: recipe.authorId }))}>
                    {recipe.authorName ?? recipe.authorEmail ?? 'Invité ou compte supprimé'}
                  </a>
                </td>
                <td>
                  {formatDate(recipe.createdAt)}
                </td>
                <td className="number">
                  {recipe.ratingAverage === null ? '—' : `${formatNumber(recipe.ratingAverage)} (${formatNumber(recipe.ratingCount)})`}
                </td>
              </tr>
            )
          }
        }
      />
    </>
  )
}

export { RecipesPage }
