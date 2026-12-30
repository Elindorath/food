import { routeOf, useRoute } from '@/routing/use-route'
import { useSession } from '@/session/session'
import { useSignOut } from '@/session/use-sign-out'

import type { ReactNode } from 'react'

const SECTIONS = [
  { label: 'Vue d’ensemble', path: '' },
  { label: 'Ingrédients', path: 'ingredients' },
  { label: 'Recettes', path: 'recipes' },
  { label: 'Comptes', path: 'users' },
] as const

type LayoutProperties = { readonly children: ReactNode; }

const Layout = ({ children }: LayoutProperties) => {
  const { section } = useRoute()
  const session = useSession()
  const signOut = useSignOut()

  return (
    <div className="layout">
      <header>
        <p className="brand">
          {'Administration'}
        </p>
        <nav aria-label="Rubriques">
          {
            SECTIONS.map(({ label, path }) => {
              return (
                <a aria-current={section === path ? 'page' : undefined} href={routeOf(path)} key={path}>
                  {label}
                </a>
              )
            })
          }
        </nav>
        {/* None in development, where the API may take its requests for those of a fixed account */}
        {
          session !== undefined && (
            <button
              className="button"
              disabled={signOut.isPending}
              onClick={
                () => {
                  signOut.mutate()
                }
              }
              type="button"
            >
              {'Se déconnecter'}
            </button>
          )
        }
      </header>
      <main>
        {children}
      </main>
    </div>
  )
}

export { Layout }
