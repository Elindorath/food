import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { ImageTile } from './image-tile'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: ImageTile,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/ImageTile',
} satisfies Meta<typeof ImageTile>

export default meta

type Story = StoryObj<typeof ImageTile>

const styles = StyleSheet.create({
  cell: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    gap: 12,
  },
  single: {
    width: 179,
  },
})

const Default: Story = {
  args: {
    label: 'Desserts',
    source: { uri: 'https://picsum.photos/id/1080/400/250' },
  },
  decorators: [
    (Story) => {
      return (
        <View style={styles.single}>
          <Story />
        </View>
      )
    },
  ],
}

const NoPhoto: Story = {
  args: {
    label: 'Dessert',
  },
  decorators: Default.decorators,
}

const Grid: Story = {
  render: () => {
    return (
      <View style={styles.grid}>
        <View style={styles.cell}>
          <ImageTile label="Desserts" source={{ uri: 'https://picsum.photos/id/1080/400/250' }} />
        </View>
        <View style={styles.cell}>
          <ImageTile label="Soupes" source={{ uri: 'https://picsum.photos/id/292/400/250' }} />
        </View>
      </View>
    )
  },
}

export { Default, Grid, NoPhoto }
