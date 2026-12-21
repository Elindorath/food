/**
 * StatGroup component types
 */

import type { IconName } from '../../tokens/icons/icons'

type StatGroupProps = {

  /** 2 to 4 figures: leave out a missing one rather than showing « 0 ». */
  stats: StatProps[];
  testID?: string;
}

type StatProps = {
  icon: IconName;
  label: string;
  value: string;

  /** « Temps total : 32 minutes »; built by the LabelsProvider from the label and value by default. */
  accessibilityLabel?: string;

  /** Secondary figure (« 20 + 12 min »). */
  detail?: string;
}

export type { StatGroupProps, StatProps }
