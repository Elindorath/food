/**
 * TokenField component types
 */

import type { AutocompleteItem } from '../autocomplete/autocomplete.types'

import type { ReactElement } from 'react'

export type TokenFieldProps = {
  onChangeText: (value: string) => void;

  /** Usually adds a chip and clears the value. */
  onSelectOption: (option: AutocompleteItem) => void;
  options: AutocompleteItem[];

  /** Typed text; suggestions show while it is not empty. */
  value: string;

  disabled?: boolean;
  helperText?: string;
  label?: string;
  placeholder?: string;
  testID?: string;

  /** InputChip elements for the values already picked; they wrap on several lines. */
  tokens?: ReactElement[];
}
