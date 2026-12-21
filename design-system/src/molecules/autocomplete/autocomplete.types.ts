/**
 * Autocomplete component types
 */

type AutocompleteItem = {
  key: string;
  label: string;
}

type AutocompleteOptionProps = {
  label: string;

  onPress?: () => void;

  /** Its first occurrence in the label is shown in bold. */
  query?: string;
  testID?: string;
}

type AutocompleteProps = {

  onChangeText: (value: string) => void;

  /** Usually adds the item and clears the value. */
  onSelectOption: (option: AutocompleteItem) => void;
  options: AutocompleteItem[];

  /** Typed text; suggestions show while it is not empty. */
  value: string;

  /** The placeholder by default. */
  accessibilityLabel?: string;

  /** The LabelsProvider's by default. */
  createLabel?: string;

  /** Shows a row creating the typed value after the options. */
  onCreate?: (value: string) => void;
  placeholder?: string;
  testID?: string;
}

export type { AutocompleteItem, AutocompleteOptionProps, AutocompleteProps }
