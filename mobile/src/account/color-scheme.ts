import { Appearance } from 'react-native'

const setColorScheme = (scheme: 'auto' | 'dark' | 'light') => {
  Appearance.setColorScheme(scheme)
}

export { setColorScheme }
