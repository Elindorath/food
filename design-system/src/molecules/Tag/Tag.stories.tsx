import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { fn } from 'storybook/test'

import { Tag } from './tag'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    selected: {
      control: 'boolean',
    },
  },
  component: Tag,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/Tag',
} satisfies Meta<typeof Tag>

export default meta

type Story = StoryObj<typeof Tag>

const Default: Story = {
  args: {
    children: 'Tag',
  },
}

const Selected: Story = {
  args: {
    children: 'Selected Tag',
    selected: true,
  },
}

const Clickable: Story = {
  args: {
    children: 'Clickable Tag',
    onPress: fn<() => void>(),
  },
}

const States: Story = {
  parameters: {
    layout: 'padded',
  },
  render: () => {
    return (
      <View style={styles.row}>
        <Tag>
          {'Default'}
        </Tag>
        <Tag selected>
          {'Selected'}
        </Tag>
      </View>
    )
  },
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
})

export { Clickable, Default, Selected, States }
