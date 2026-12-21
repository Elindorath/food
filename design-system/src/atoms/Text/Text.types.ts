/**
 * Text component types
 */

import type { TextColor } from '../../theme/types'
import type { Typography } from '../../tokens/typography/typography'

import type { TextProps as RNTextProps } from 'react-native'

type TextAlign = 'center' | 'left' | 'right'

type TextProps = Omit<RNTextProps, 'style'> & {
  align?: TextAlign;
  testID?: string;
  textColor?: TextColor;
  variant?: TextVariant;
}

type TextVariant = keyof Typography

export type { TextAlign, TextProps, TextVariant }
