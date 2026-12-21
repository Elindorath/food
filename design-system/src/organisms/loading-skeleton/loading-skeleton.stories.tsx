import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { LoadingSkeleton } from './loading-skeleton'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    height: {
      control: 'number',
    },
    type: {
      control: 'select',
      options: ['text', 'card', 'circle', 'rect'],
    },
    width: {
      control: 'number',
    },
  },
  component: LoadingSkeleton,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Organisms/LoadingSkeleton',
} satisfies Meta<typeof LoadingSkeleton>

export default meta

type Story = StoryObj<typeof LoadingSkeleton>

const Text: Story = {
  args: {
    type: 'text',
    width: 200,
  },
}

const Card: Story = {
  args: {
    height: 200,
    type: 'card',
    width: 300,
  },
}

const Circle: Story = {
  args: {
    type: 'circle',
    width: 50,
  },
}

const Rect: Story = {
  args: {
    height: 150,
    type: 'rect',
    width: 250,
  },
}

const MultipleText: Story = {
  parameters: {
    layout: 'padded',
  },
  render: () => {
    return (
      <View style={styles.lines}>
        <LoadingSkeleton height={20} type="text" />
        <LoadingSkeleton height={20} type="text" width={240} />
        <LoadingSkeleton height={20} type="text" width={270} />
      </View>
    )
  },
}

const CardSkeleton: Story = {
  parameters: {
    layout: 'padded',
  },
  render: () => {
    return (
      <View style={styles.card}>
        <View style={styles.cardImage}>
          <LoadingSkeleton height={150} type="card" />
        </View>
        <LoadingSkeleton height={16} type="text" />
        <LoadingSkeleton height={16} type="text" width={210} />
      </View>
    )
  },
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    width: 300,
  },
  cardImage: {
    marginBottom: 4,
  },
  lines: {
    gap: 8,
    width: 300,
  },
})

export { Card, CardSkeleton, Circle, MultipleText, Rect, Text }
