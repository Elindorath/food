'use strict'

module.exports = function babelConfig(api) {
  api.cache(true)

  return {
    plugins: [
      // `babel-preset-expo` strips Flow types from every file; `declare` class fields need this option.
      ['@babel/plugin-transform-flow-strip-types', { allowDeclareFields: true }],
      '@lingui/babel-plugin-lingui-macro',
      'react-native-worklets/plugin',
    ],
    presets: [['babel-preset-expo', { jsxRuntime: 'automatic' }]],
  }
}
