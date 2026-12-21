/**
 * InputChip component types
 */

type InputChipProps = {

  /** An excluded value starts with « Sans » so the meaning never relies on color alone. */
  children: string;

  /** Built by the LabelsProvider from the label by default. */
  accessibilityLabel?: string;
  onRemove?: () => void;
  testID?: string;
  tone?: InputChipTone;
}

type InputChipTone = 'exclude' | 'include'

export type { InputChipProps, InputChipTone }
