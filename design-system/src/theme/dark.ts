/**
 * Dark theme configuration
 */

import { colors } from '../tokens/colors/colors'

import type { Theme } from './types'

export const darkTheme = {
  colors: {
    // Backgrounds (surfaces)
    background: {
      accent: colors.secondary['500'],
      accentStrong: colors.secondary['300'],
      accentWeak: colors.secondary['400'],
      default: colors.neutral['900'],
      defaultStrong: colors.neutral['700'],
      destructive: colors.error['400'],
      destructiveStrong: colors.error['300'],
      error: colors.error['900'],
      errorStrong: colors.error['900'],
      errorWeak: colors.error['800'],
      info: colors.info['900'],
      infoStrong: colors.info['900'],
      infoWeak: colors.info['800'],
      primary: colors.primary['900'],
      primaryStrong: colors.primary['900'],
      primaryWeak: colors.primary['800'],
      success: colors.success['900'],
      successStrong: colors.success['900'],
      successWeak: colors.success['800'],
      surface: colors.neutral['800'],
      warning: colors.warning['900'],
      warningStrong: colors.warning['900'],
      warningWeak: colors.warning['800'],
    },

    // Borders (more subtle in dark mode)
    border: {
      action: colors.secondary['400'],
      active: colors.primary['400'],
      default: colors.neutral['500'],
      // Replaces the shadow, invisible on a dark background
      elevation: colors.neutral['700'],
      error: colors.error['400'],
      subtle: colors.neutral['700'],
      success: colors.success['400'],
    },

    // Icons
    icon: {
      active: colors.primary['400'],
      default: colors.neutral['200'],
      error: colors.error['400'],
      heart: colors.secondary['400'],
      info: colors.info['400'],
      onAccent: colors.neutral['900'],
      onDefault: colors.neutral['50'],
      secondary: colors.neutral['500'],
      success: colors.success['400'],
      tertiary: colors.neutral['600'],
      warning: colors.warning['400'],
    },

    // Overlays
    overlay: {
      frost: 'rgba(45, 52, 54, 0.7)',
      image: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.8) 100%)',
      // Darker to better separate modals
      scrim: 'rgba(0, 0, 0, 0.6)',
    },

    // Texts (inversion of the neutral scale, pastel tones for status texts)
    text: {
      error: colors.error['300'],
      info: colors.info['300'],
      link: colors.primary['300'],
      onAccent: colors.neutral['900'],
      onDefault: colors.neutral['50'],
      onDestructive: colors.neutral['900'],
      primary: colors.neutral['50'],
      secondary: colors.neutral['400'],
      success: colors.success['300'],
      tertiary: colors.neutral['500'],
      warning: colors.warning['300'],
    },
  },
} as const satisfies Theme

export type DarkTheme = typeof darkTheme
