/** `react-native-web` cannot override the color scheme: the app keeps that of the browser. */
const setColorScheme: (scheme: 'auto' | 'dark' | 'light') => void = () => {
  // Nothing to set.
}

export { setColorScheme }
