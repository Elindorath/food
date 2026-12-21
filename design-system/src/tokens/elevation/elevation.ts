/**
 * Design tokens for elevations
 * Shadow styles matching the Figma effect styles elevation/*
 */

import { Platform } from 'react-native'

export const elevation = {
  lg: {
    ...Platform.select({
      android: {
        elevation: 4,
      },
      ios: {
        shadowColor: '#000',
        shadowOffset: { height: 4, width: 0 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      web: {
        boxShadow: '0 4px 8px 0 rgba(0, 0, 0, 0.15)',
      },
    }),
  },
  md: {
    ...Platform.select({
      android: {
        elevation: 2,
      },
      ios: {
        shadowColor: '#000',
        shadowOffset: { height: 2, width: 0 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      web: {
        boxShadow: '0 2px 4px 0 rgba(0, 0, 0, 0.1)',
      },
    }),
  },
  none: {
    ...Platform.select({
      android: {
        elevation: 0,
      },
      ios: {
        shadowColor: '#000',
        shadowOffset: { height: 0, width: 0 },
        shadowOpacity: 0,
        shadowRadius: 0,
      },
      web: {
        boxShadow: 'none',
      },
    }),
  },
  sm: {
    ...Platform.select({
      android: {
        elevation: 1,
      },
      ios: {
        shadowColor: '#000',
        shadowOffset: { height: 1, width: 0 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      },
      web: {
        boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
      },
    }),
  },
  xl: {
    ...Platform.select({
      android: {
        elevation: 8,
      },
      ios: {
        shadowColor: '#000',
        shadowOffset: { height: 8, width: 0 },
        shadowOpacity: 0.2,
        shadowRadius: 16,
      },
      web: {
        boxShadow: '0 8px 16px 0 rgba(0, 0, 0, 0.2)',
      },
    }),
  },
} as const

export type Elevation = typeof elevation
