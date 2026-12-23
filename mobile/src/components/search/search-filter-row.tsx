import { FilterButton, InputChip, Tag } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'

import type { EmptyStateProps, InputChipTone } from '@food/design-system'
import type { I18n } from '@lingui/core'

type SearchFilter = {
  label: string;
  onRemove: () => void;

  /** Tells apart filters of the same label; the label by default. */
  key?: string;
  tone?: InputChipTone;
}

type SearchFilters = {
  readonly active?: SearchFilter[];

  /** Number of filters set in the Filtres panel. */
  readonly count?: number;

  /** Opens the Filtres panel; « Filtres » is hidden without it. */
  readonly onPress?: () => void;

  /** Brings back the filters of the preferences, from the state without results. */
  readonly onReset?: () => void;

  /** Quick filters, shown while no filter is active. */
  readonly shortcuts?: SearchShortcut[];
}

type SearchShortcut = {
  label: string;
  onPress: () => void;
}

/** The longest text the API accepts. */
const SEARCH_MAX_LENGTH = 100

/** @returns e.g. « 12 recettes », or « 12 recettes · selon vos préférences » when `hasPreferences` */
const formatResultCount = (i18n: I18n, count: number, hasPreferences = false) => {
  const recipes = i18n._(msg`${plural(count, { one: '# recette', other: '# recettes' })}`)

  return hasPreferences ? i18n._(msg`${recipes} · selon vos préférences`) : recipes
}

/** The state without results: « Aucune recette avec ces N filtres » while filters are active. */
const searchEmptyStateOf = (i18n: I18n, filters: SearchFilters | undefined): EmptyStateProps => {
  const count = filters?.count ?? 0

  if (count === 0) {
    return { message: i18n._(msg`Essayez de modifier vos critères de recherche`), title: i18n._(msg`Aucun résultat`) }
  }

  return {
    action: filters?.onReset && { label: i18n._(msg`Réinitialiser les filtres`), onPress: filters.onReset },
    message: i18n._(msg`Modifiez ou retirez des filtres.`),
    title: i18n._(msg`${plural(count, { one: 'Aucune recette avec ce filtre', other: 'Aucune recette avec ces # filtres' })}`),
  }
}

/** « Filtres » when it opens the panel, then the active filters or, without any, the shortcuts. */
const SearchFilterRow = ({ active = [], count, onPress, shortcuts = [] }: Omit<SearchFilters, 'onReset'>) => {
  return (
    <>
      {onPress !== undefined && <FilterButton count={count} onPress={onPress} />}
      {
        active.length > 0
          ? active.map(({ key, label, onRemove, tone }) => {
              return (
                <InputChip key={key ?? label} onRemove={onRemove} tone={tone}>
                  {label}
                </InputChip>
              )
            })
          : shortcuts.map(({ label, onPress: onShortcutPress }) => {
              return (
                <Tag key={label} onPress={onShortcutPress}>
                  {label}
                </Tag>
              )
            })
      }
    </>
  )
}

export { formatResultCount, SEARCH_MAX_LENGTH, searchEmptyStateOf, SearchFilterRow }
export type { SearchFilter, SearchFilters, SearchShortcut }
