import { LabelsProvider } from '@food/design-system'
import { plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useMemo } from 'react'

import type { DesignSystemLabels } from '@food/design-system'
import type { ReactNode } from 'react'

/** The design-system components' own texts, in the active locale. */
export const DesignSystemLabelsProvider = ({ children }: { readonly children: ReactNode; }) => {
  const { t } = useLingui()

  const labels = useMemo<DesignSystemLabels>(() => {
    return {
      back: t`Retour`,
      close: t`Fermer`,
      filters: t`Filtres`,
      retry: t`Réessayer`,
      search: t`Rechercher`,
      showMessage: t`Voir`,
      sortPrefix: t`Trier :`,
      activeFilters: (label, count) => {
        return t`${label}, ${plural(count, { one: '# actif', other: '# actifs' })}`
      },
      code: (length) => {
        return t`${plural(length, { one: 'Code à # chiffre', other: 'Code à # chiffres' })}`
      },
      createOption: (query) => {
        return t`Créer « ${query} »`
      },
      decrease: (label) => {
        return label === undefined ? t`Diminuer` : t`Diminuer ${label}`
      },
      increase: (label) => {
        return label === undefined ? t`Augmenter` : t`Augmenter ${label}`
      },
      rangeMaximum: (label) => {
        return label === undefined ? t`Maximum` : t`${label}, maximum`
      },
      rangeMinimum: (label) => {
        return label === undefined ? t`Minimum` : t`${label}, minimum`
      },
      rating: (value, max) => {
        return t`${value} sur ${max}`
      },
      removeChip: (label) => {
        return t`Retirer ${label}`
      },
      sortBy: (value) => {
        return t`Trier par ${value}`
      },
      stat: (label, value) => {
        return t`${label} : ${value}`
      },
    }
  }, [t])

  return (
    <LabelsProvider labels={labels}>
      {children}
    </LabelsProvider>
  )
}
