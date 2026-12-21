import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

import { NumberedItem } from './numbered-item'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: NumberedItem,
  tags: ['autodocs'],
  title: 'Molecules/NumberedItem',
} satisfies Meta<typeof NumberedItem>

export default meta

type Story = StoryObj<typeof NumberedItem>

const styles = StyleSheet.create({
  list: {
    gap: spacing['4'],
  },
})

const Default: Story = {
  args: {
    children: 'Mélanger la farine et les œufs.',
    number: 1,
  },
}

const WithCaption: Story = {
  args: {
    caption: '30 min',
    children: 'Laisser reposer la pâte.',
    number: 2,
  },
}

const List: Story = {
  render: () => {
    return (
      <View style={styles.list}>
        <NumberedItem number={1}>
          {'Mélanger la farine et les œufs.'}
        </NumberedItem>
        <NumberedItem caption="30 min" number={2}>
          {'Laisser reposer la pâte, couverte d’un linge, à température ambiante.'}
        </NumberedItem>
        <NumberedItem caption="2 min par crêpe" number={3}>
          {'Cuire dans une poêle chaude et beurrée.'}
        </NumberedItem>
      </View>
    )
  },
}

export { Default, List, WithCaption }
