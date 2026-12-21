/**
 * SearchBar component types
 */

import type { InputProps } from '../../atoms/input/input.types'

export type SearchBarProps = Omit<InputProps, 'accessory' | 'label'> & {
  onSearch?: (query: string) => void;
  placeholder?: string;
}
