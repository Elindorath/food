import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { configureStyles } from '../src/react-native-unistyles'
import { FontLoader } from '../src/technical/font-loader/font-loader.tsx'
import { LabelsProvider } from '../src/technical/labels/labels.tsx'

import { labels } from './labels'

import type { Preview } from '@storybook/react-native-web-vite'

configureStyles()

const preview: Preview = {
  decorators: [
    (Story) => {
      return (
        <LabelsProvider labels={labels}>
          <FontLoader>
            <View style={styles.container}>
              <Story />
            </View>
          </FontLoader>
        </LabelsProvider>
      )
    },
  ],
  parameters: {
    backgrounds: {
      default: 'light',
      values: [
        {
          name: 'light',
          value: '#FFFFFF',
        },
        {
          name: 'dark',
          value: '#1A1A1A',
        },
      ],
    },
    controls: {
      matchers: {
        color: /(?:background|color)$/iu,
        date: /Date$/iu,
      },
    },
  },
}

const styles = StyleSheet.create((theme) => {
  return {
    container: {
      backgroundColor: theme.colors.background.default,
      padding: 16,
    },
  }
})

export default preview
