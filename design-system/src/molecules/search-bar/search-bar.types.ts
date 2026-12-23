/**
 * SearchBar component types
 */

import type { InputProps } from '../../atoms/input/input.types'

import type { Except } from 'type-fest'

/** With `value`, the text shown is `value`; without it, the bar keeps the text typed. */
export type SearchBarProps = Except<InputProps, 'accessory' | 'label'> & {

  /** The search icon or the return key was pressed. */
  onSearch?: (query: string) => void;
}
