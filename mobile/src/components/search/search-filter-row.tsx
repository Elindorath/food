import { FilterButton, InputChip, Tag } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'

import type { InputChipTone } from '@food/design-system'
import type { I18n } from '@lingui/core'

type SearchFilter = {
  label: string;
  onRemove: () => void;
  tone?: InputChipTone;
}

type SearchFilters = {
  readonly active?: SearchFilter[];

  /** Number of filters set in the Filtres panel. */
  readonly count?: number;

  /** Opens the Filtres panel; « Filtres » is hidden without it. */
  readonly onPress?: () => void;

  /** Quick filters, shown while no filter is active. */
  readonly shortcuts?: SearchShortcut[];
}

type SearchShortcut = {
  label: string;
  onPress: () => void;
}

const formatResultCount = (i18n: I18n, count: number) => {
  return i18n._(msg`${plural(count, { one: '# recette', other: '# recettes' })}`)
}

/** « Filtres » when it opens the panel, then the active filters or, without any, the shortcuts. */
const SearchFilterRow = ({ active = [], count, onPress, shortcuts = [] }: SearchFilters) => {
  return (
    <>
      {onPress !== undefined && <FilterButton count={count} onPress={onPress} />}
      {
        active.length > 0
          ? active.map(({ label, onRemove, tone }) => {
              return (
                <InputChip key={label} onRemove={onRemove} tone={tone}>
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

export { formatResultCount, SearchFilterRow }
export type { SearchFilter, SearchFilters, SearchShortcut }
