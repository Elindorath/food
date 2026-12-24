/**
 * Labels types
 */

import type { ReactNode } from 'react'

/** Texts of the components themselves, in the language of the app. Screen content stays in props. */
type DesignSystemLabels = {

  /** Accessibility label of an active FilterButton, e.g. « Filtres, 3 actifs ». */
  activeFilters: (label: string, count: number) => string;

  /** Back button of BottomSheet and CollectionLayout. */
  back: string;

  /** Close button of BottomSheet and Banner. */
  close: string;

  /** Accessibility label of CodeInput, e.g. « Code à 6 chiffres ». */
  code: (length: number) => string;

  /** Last row of Autocomplete, e.g. « Créer « cit » ». */
  createOption: (query: string) => string;

  /** Stepper buttons, with the Stepper's label when it has one. */
  decrease: (label?: string) => string;

  /** FilterButton text, e.g. « Filtres ». */
  filters: string;
  increase: (label?: string) => string;
  rangeMaximum: (label?: string) => string;

  /** Thumbs of a range Slider, with the Slider's label when it has one. */
  rangeMinimum: (label?: string) => string;

  /** Accessibility label of Rating, e.g. « 4 sur 5 ». */
  rating: (value: string, max: number) => string;

  /** Accessibility label of InputChip, e.g. « Retirer Dessert ». */
  removeChip: (label: string) => string;

  /** Retry button of ErrorState. */
  retry: string;

  /** Accessibility label of the search button of SearchBar. */
  search: string;

  /** Message action of ActionBar, e.g. « Voir ». */
  showMessage: string;

  /** Accessibility label of SortButton, e.g. « Trier par Pertinence ». */
  sortBy: (value: string) => string;

  /** SortButton text before the order, e.g. « Trier : ». */
  sortPrefix: string;

  /** Accessibility label of a Stat, e.g. « Temps total : 32 min ». */
  stat: (label: string, value: string) => string;
}

type LabelsProviderProps = {
  children: ReactNode;
  labels: DesignSystemLabels;
}

export type { DesignSystemLabels, LabelsProviderProps }
