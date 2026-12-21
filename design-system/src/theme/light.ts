/**
 * Light theme configuration
 */

import { colors } from '../tokens/colors/colors'

import type { Theme } from './types'

export const lightTheme = {
  colors: {
    // Backgrounds (surfaces)
    background: {
      accent: colors.secondary['500'],
      accentStrong: colors.secondary['300'],
      accentWeak: colors.secondary['400'],
      default: colors.neutral['50'],
      defaultStrong: colors.neutral['200'],
      destructive: colors.error['600'],
      destructiveStrong: colors.error['700'],
      error: colors.error['100'],
      errorStrong: colors.error['200'],
      errorWeak: colors.error['50'],
      info: colors.info['100'],
      infoStrong: colors.info['200'],
      infoWeak: colors.info['50'],
      primary: colors.primary['500'],
      primaryStrong: colors.primary['600'],
      primaryWeak: colors.primary['400'],
      success: colors.success['100'],
      successStrong: colors.success['200'],
      successWeak: colors.success['50'],
      surface: colors.neutral['100'],
      warning: colors.warning['100'],
      warningStrong: colors.warning['200'],
      warningWeak: colors.warning['50'],
    },

    // Borders
    border: {
      action: colors.secondary['500'],
      active: colors.primary['600'],
      default: colors.neutral['600'],
      elevation: 'transparent',
      error: colors.error['500'],
      subtle: colors.neutral['200'],
      success: colors.success['500'],
    },

    // Icons
    icon: {
      active: colors.primary['600'],
      default: colors.neutral['700'],
      error: colors.error['500'],
      heart: colors.secondary['500'],
      info: colors.info['500'],
      onAccent: colors.neutral['900'],
      onDefault: colors.neutral['900'],
      secondary: colors.neutral['600'],
      success: colors.success['500'],
      // 1.9:1 on background.default
      tertiary: colors.neutral['400'],
      warning: colors.warning['500'],
    },

    // Overlays (Modals, tooltips, images)
    overlay: {
      frost: 'rgba(249, 251, 247, 0.8)',
      image: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.6) 100%)',
      scrim: 'rgba(45, 52, 54, 0.4)',
    },

    // Texts
    text: {
      // AA contrast
      error: colors.error['700'],
      info: colors.info['700'],
      link: colors.primary['700'],
      onAccent: colors.neutral['900'],
      onDefault: colors.neutral['900'],
      onDestructive: colors.neutral['50'],
      primary: colors.neutral['900'],
      secondary: colors.neutral['700'],
      // AA contrast
      success: colors.success['700'],
      tertiary: colors.neutral['600'],
      warning: colors.warning['800'],
    },
  },
} as const satisfies Theme

export type LightTheme = typeof lightTheme
