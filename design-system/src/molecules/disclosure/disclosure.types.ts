/**
 * Disclosure component types
 */

import type { ReactNode } from 'react'

type DisclosureLevel = 'h4' | 'h5'

type DisclosureProps = {
  children: ReactNode;
  title: string;
  defaultExpanded?: boolean;

  /** Controls the state; omit it to let the Disclosure manage it from defaultExpanded. */
  expanded?: boolean;

  /** Matches the heading level of the sibling sections. */
  level?: DisclosureLevel;
  onExpandedChange?: (isExpanded: boolean) => void;
  showDivider?: boolean;

  /** Stays visible when collapsed, e.g. « 2 actifs ». */
  summary?: string;
  testID?: string;
}

export type { DisclosureLevel, DisclosureProps }
