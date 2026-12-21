/**
 * Text component types
 */

import type { TextColor } from '../../theme/types'
import type { Typography } from '../../tokens/typography/typography'

import type { TextProps as RNTextProps } from 'react-native'
import type { Except } from 'type-fest'

type TextAlign = 'center' | 'left' | 'right'

type TextProps = Except<RNTextProps, 'style'> & {
  align?: TextAlign;
  textColor?: TextColor;
  variant?: TextVariant;
}

type TextVariant = keyof Typography

export type { TextAlign, TextProps, TextVariant }
