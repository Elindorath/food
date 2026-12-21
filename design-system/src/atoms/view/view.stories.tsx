import { StyleSheet } from 'react-native-unistyles'

import { Text } from '../text/text'

import { View } from './view'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: View,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/View',
} satisfies Meta<typeof View>

export default meta

type Story = StoryObj<typeof View>

const Default: Story = {
  args: {
    children: <Text>
      {'View content'}
    </Text>,
  },
}

const WithBackground: Story = {
  args: {
    children: <Text>
      {'View with background color'}
    </Text>,
    style: { backgroundColor: '#F3F4F6', borderRadius: 8, padding: 16 },
  },
}

const WithBorder: Story = {
  args: {
    children: <Text>
      {'View with border'}
    </Text>,
    style: { borderColor: '#E5E7EB', borderRadius: 8, borderWidth: 1, padding: 16 },
  },
}

const Nested: Story = {
  parameters: {
    layout: 'padded',
  },
  render: () => {
    return (
      <View style={styles.parent}>
        <Text variant="h4">
          {'Parent View'}
        </Text>
        <View style={styles.child}>
          <Text>
            {'Nested View'}
          </Text>
        </View>
      </View>
    )
  },
}

const styles = StyleSheet.create((theme) => {
  return {
    child: {
      backgroundColor: theme.colors.background.default,
      borderRadius: 4,
      padding: 12,
    },
    parent: {
      backgroundColor: theme.colors.background.surface,
      gap: 8,
      padding: 16,
    },
  }
})

export { Default, Nested, WithBackground, WithBorder }
