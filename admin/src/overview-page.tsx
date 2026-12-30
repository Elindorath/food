import { routeOf } from './routing/use-route'
import { formatNumber } from './utils/format'

import type { AdminSummary } from './api/gen/types/AdminSummary'

type OverviewPageProperties = { readonly summary: AdminSummary; }

const OverviewPage = ({ summary }: OverviewPageProperties) => {
  const figures = [
    { href: routeOf('ingredients'), label: 'Ingrédients', value: summary.ingredientCount },
    { href: routeOf('ingredients', new URLSearchParams({ toReview: 'ALLERGENS' })), label: 'Allergène inconnu', value: summary.unknownAllergenCount },
    { href: routeOf('ingredients', new URLSearchParams({ toReview: 'DIET' })), label: 'Régime inconnu', value: summary.unknownDietCount },
    { href: routeOf('recipes'), label: 'Recettes', value: summary.recipeCount },
    { href: routeOf('users'), label: 'Comptes', value: summary.accountCount },
    { href: routeOf('users', new URLSearchParams({ kind: 'GUEST' })), label: 'Invités', value: summary.guestCount },
  ]

  return (
    <>
      <h1>
        {'Vue d’ensemble'}
      </h1>
      <ul className="figures">
        {
          figures.map(({ href, label, value }) => {
            return (
              <li key={label}>
                <a href={href}>
                  <strong>
                    {formatNumber(value)}
                  </strong>
                  {' '}
                  <span>
                    {label}
                  </span>
                </a>
              </li>
            )
          })
        }
      </ul>
    </>
  )
}

export { OverviewPage }
