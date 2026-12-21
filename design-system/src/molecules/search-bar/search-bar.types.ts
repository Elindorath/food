/**
 * SearchBar component types
 */

import type { InputProps } from '../../atoms/input/input.types'

import type { Except } from 'type-fest'

export type SearchBarProps = Except<InputProps, 'accessory' | 'label'> & {
  onSearch?: (query: string) => void;
}
