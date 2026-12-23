import { DarkTheme, DefaultTheme } from '@react-navigation/native'
import { useUnistyles } from 'react-native-unistyles'

/** The theme of the navigators: the background behind the screens, seen during their transitions, is that of the design system. */
export const useNavigationTheme = () => {
  const { rt, theme } = useUnistyles()
  const base = rt.themeName === 'dark' ? DarkTheme : DefaultTheme

  return { ...base, colors: { ...base.colors, background: theme.colors.background.default } }
}
