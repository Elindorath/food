/**
 * Design tokens for typography
 * Defines font families, sizes, line heights, and letter spacing
 */

import type { Fonts } from '../../../assets/main'

// The weight is carried by the font family (see assets/main.ts).
const fontFamily = {
  body: 'Inter-Regular',
  bodyMedium: 'Inter-Medium',
  bodySemiBold: 'Inter-SemiBold',
  titleBold: 'Lora-Bold',
  titleSemiBold: 'Lora-SemiBold',
} as const satisfies { [key: string]: keyof typeof Fonts; }

const fontSize = {
  '2xl': 24,
  '3xl': 30,
  '4xl': 36,
  // eslint-disable-next-line unicorn/no-unused-properties -- Completes the scale
  '5xl': 48,
  // eslint-disable-next-line unicorn/no-unused-properties -- Completes the scale
  '6xl': 60,
  'base': 16,
  'lg': 18,
  'sm': 14,
  'xl': 20,
  'xs': 12,
} as const

const letterSpacing = {
  normal: 0,
  tight: -0.25,
  tighter: -0.5,
  wide: 0.25,
  // eslint-disable-next-line unicorn/no-unused-properties -- Completes the scale
  wider: 0.5,
  // eslint-disable-next-line unicorn/no-unused-properties -- Completes the scale
  widest: 1,
} as const

// lineHeight is in pixels, as React Native expects.
export const typography = {
  body: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.base,
    letterSpacing: letterSpacing.normal,
    lineHeight: 24,
  },
  bodySmall: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    letterSpacing: letterSpacing.normal,
    lineHeight: 21,
  },
  bodyStrong: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: fontSize.base,
    letterSpacing: letterSpacing.normal,
    lineHeight: 24,
  },
  caption: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
    letterSpacing: letterSpacing.wide,
    lineHeight: 17,
  },
  captionStrong: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: fontSize.xs,
    letterSpacing: letterSpacing.wide,
    lineHeight: 17,
  },
  h1: {
    fontFamily: fontFamily.titleBold,
    fontSize: fontSize['4xl'],
    letterSpacing: letterSpacing.tighter,
    lineHeight: 45,
  },
  h2: {
    fontFamily: fontFamily.titleBold,
    fontSize: fontSize['3xl'],
    letterSpacing: letterSpacing.tight,
    lineHeight: 38,
  },
  h3: {
    fontFamily: fontFamily.titleSemiBold,
    fontSize: fontSize['2xl'],
    letterSpacing: letterSpacing.normal,
    lineHeight: 31,
  },
  h4: {
    fontFamily: fontFamily.titleSemiBold,
    fontSize: fontSize.xl,
    letterSpacing: letterSpacing.normal,
    lineHeight: 27,
  },
  h5: {
    fontFamily: fontFamily.titleSemiBold,
    fontSize: fontSize.lg,
    letterSpacing: letterSpacing.normal,
    lineHeight: 25,
  },
  h6: {
    fontFamily: fontFamily.titleSemiBold,
    fontSize: fontSize.base,
    letterSpacing: letterSpacing.normal,
    lineHeight: 24,
  },
  label: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: fontSize.sm,
    letterSpacing: letterSpacing.normal,
    lineHeight: 20,
  },
  labelStrong: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: fontSize.sm,
    letterSpacing: letterSpacing.normal,
    lineHeight: 20,
  },
} as const

export type Typography = typeof typography
