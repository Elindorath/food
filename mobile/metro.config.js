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
  sourceExts: [...config.resolver.sourceExts, 'po', 'pot'],
}

module.exports = withUnistylesConfig(config)
