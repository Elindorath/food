import type { StorybookConfig } from '@storybook/react-native-web-vite'

const config: StorybookConfig = {
  addons: [
    '@storybook/addon-links',
    '@storybook/addon-onboarding',
    '@storybook/addon-a11y',
    '@storybook/addon-docs',
    '@storybook/addon-vitest',
  ],
  framework: {
    name: '@storybook/react-native-web-vite',
    options: {
      pluginReactOptions: {
        babel: {
          plugins: [
            'babel-plugin-react-compiler',
            ['react-native-unistyles/plugin', {
              root: './src',
            }],
            'react-native-worklets/plugin',
          ],
        },
        jsxRuntime: 'automatic',
      },
    },
  },
  stories: ['../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
}

export default config
