/**
 * ContentSection component types
 */

import type { ReactNode } from 'react'

type ContentSectionProps = {
  children: ReactNode;
  title: string;

  /** Divider under the title. */
  divider?: boolean;

  /** 16px side padding, for a section placed directly in an edge-to-edge screen. */
  inset?: boolean;
  testID?: string;
  titleLevel?: ContentSectionTitleLevel;
}

type ContentSectionTitleLevel = 'h4' | 'h5'

export type { ContentSectionProps, ContentSectionTitleLevel }
