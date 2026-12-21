import './src/intl-polyfills'
// Configures the design-system themes before any StyleSheet.create runs.
import './src/unistyles'
import './src/i18n'

import { registerRootComponent } from 'expo'

import { App } from './app'

/*
 * RegisterRootComponent calls AppRegistry.registerComponent('main', () => App);
 * It also ensures that whether you load the app in Expo Go or in a native build,
 * the environment is set up appropriately
 */
registerRootComponent(App)
