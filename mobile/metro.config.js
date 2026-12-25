'use strict'

const { getDefaultConfig } = require('expo/metro-config')
const { withUnistylesConfig } = require('react-native-unistyles/metro')

const config = getDefaultConfig(__dirname)

// `.po` catalogs are compiled when imported.
config.transformer = {
  ...config.transformer,
  babelTransformerPath: require.resolve('@lingui/metro-transformer/expo'),
}
config.resolver = {
  ...config.resolver,
  // Hidden folders of `node_modules` hold the caches of tools like Vitest: a write there would refresh the running app.
  // eslint-disable-next-line require-unicode-regexp -- Metro joins these patterns, which must all have the same flags
  blockList: [...config.resolver.blockList, /[\\/]node_modules[\\/]\.[^\\/]+[\\/]/],
  sourceExts: [...config.resolver.sourceExts, 'po', 'pot'],
}

module.exports = withUnistylesConfig(config)
