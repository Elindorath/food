/**
 * LabelsProvider - Gives the components their own texts
 */

import { createContext, use } from 'react'

import type { DesignSystemLabels, LabelsProviderProps } from './labels.types'

const LabelsContext = createContext<DesignSystemLabels | undefined>(undefined)

LabelsContext.displayName = 'LabelsContext'

/** Needed above any component with a text of its own. */
const LabelsProvider = ({ children, labels }: LabelsProviderProps) => {
  return (
    <LabelsContext value={labels}>
      {children}
    </LabelsContext>
  )
}

const useLabels = () => {
  const labels = use(LabelsContext)

  if (labels === undefined) {
    throw new Error('useLabels must be used inside a LabelsProvider')
  }

  return labels
}

export { LabelsProvider, useLabels }
