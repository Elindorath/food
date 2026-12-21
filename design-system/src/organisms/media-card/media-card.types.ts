/**
 * MediaCard component types
 */

import type { ImageProps } from '../../atoms/image/image.types'

import type { ReactNode } from 'react'

type MediaCardMedia = Pick<ImageProps, 'accessibilityLabel' | 'source'>

type MediaCardProps = {
  title: string;

  /** Up to two lines. */
  description?: string;

  /** At the bottom, e.g. Tags. */
  footer?: ReactNode;

  /** Full-width picture, 200px high, at the top of the card. */
  media?: MediaCardMedia;

  /** Under the texts, e.g. Badges. */
  meta?: ReactNode;

  /** Makes the card pressable. */
  onPress?: () => void;
  testID?: string;
}

export type { MediaCardMedia, MediaCardProps }
