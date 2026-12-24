import type { DesignSystemLabels } from '../src/technical/labels/labels.types'

/** French labels, as the app provides them. */
export const labels: DesignSystemLabels = {
  back: 'Retour',
  close: 'Fermer',
  filters: 'Filtres',
  retry: 'Réessayer',
  search: 'Rechercher',
  showMessage: 'Voir',
  sortPrefix: 'Trier :',
  activeFilters: (label, count) => {
    return `${label}, ${count} actif${count > 1 ? 's' : ''}`
  },
  code: (digitCount) => {
    return `Code à ${digitCount} chiffres`
  },
  createOption: (query) => {
    return `Créer « ${query} »`
  },
  decrease: (label) => {
    return label === undefined ? 'Diminuer' : `Diminuer ${label}`
  },
  increase: (label) => {
    return label === undefined ? 'Augmenter' : `Augmenter ${label}`
  },
  rangeMaximum: (label) => {
    return label === undefined ? 'Maximum' : `${label}, maximum`
  },
  rangeMinimum: (label) => {
    return label === undefined ? 'Minimum' : `${label}, minimum`
  },
  rating: (value, max) => {
    return `${value} sur ${max}`
  },
  removeChip: (label) => {
    return `Retirer ${label}`
  },
  sortBy: (value) => {
    return `Trier par ${value}`
  },
  stat: (label, value) => {
    return `${label} : ${value}`
  },
}
