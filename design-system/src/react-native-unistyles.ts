import { StyleSheet } from 'react-native-unistyles'

import { darkTheme } from './theme/dark'
import { lightTheme } from './theme/light'

const appThemes = {
  dark: darkTheme,
  light: lightTheme,
}

type AppThemes = typeof appThemes

/* eslint-disable perfectionist/sort-objects -- Unistyles requires the breakpoints in ascending order, from 0 */
const breakpoints = {
  xs: 0,
  sm: 576,
  md: 768,
  lg: 992,
  xl: 1_200,
}
/* eslint-enable perfectionist/sort-objects */

type AppBreakpoints = typeof breakpoints

declare module 'react-native-unistyles' {
  /* eslint-disable @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type, import-x/group-exports -- Required to override the existing types */
  export interface UnistylesBreakpoints extends AppBreakpoints {}
  export interface UnistylesThemes extends AppThemes {}
  /* eslint-enable */
}

const settings = {
  initialTheme: 'light',

  /*
   * TODO: Implement theme switching
   * initialTheme: () => {
   *   // get preferred theme from user's preferences/MMKV/SQL/StanJS etc.
   *   return storage.getString('preferredTheme') ?? 'light'
   * }
   */
} as const

const configureStyles = () => {
  StyleSheet.configure({
    breakpoints,
    settings,
    themes: appThemes,
  })
}

export { configureStyles }
