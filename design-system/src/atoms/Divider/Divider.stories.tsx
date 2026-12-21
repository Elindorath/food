import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { Text } from '../text/text'

import { Divider } from './divider'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    color: {
      control: 'color',
    },
    orientation: {
      control: 'select',
      options: ['horizontal', 'vertical'],
    },
  },
  component: Divider,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Divider',
} satisfies Meta<typeof Divider>

export default meta

type Story = StoryObj<typeof Divider>

const Horizontal: Story = {
  args: {
    orientation: 'horizontal',
  },
  render: (args) => {
    return (
      <View style={styles.horizontalContainer}>
        <Text>
          {'Content above'}
        </Text>
        <Divider {...args} />
        <Text>
          {'Content below'}
        </Text>
      </View>
    )
  },
}

const Vertical: Story = {
  args: {
    orientation: 'vertical',
  },
  render: (args) => {
    return (
      <View style={styles.verticalContainer}>
        <Text>
          {'Left'}
        </Text>
        <Divider {...args} />
        <Text>
          {'Right'}
        </Text>
      </View>
    )
  },
}

const CustomColor: Story = {
  args: {
    color: '#3B82F6',
    orientation: 'horizontal',
  },
  render: (args) => {
    return (
      <View style={styles.horizontalContainer}>
        <Text>
          {'Custom color divider'}
        </Text>
        <Divider {...args} />
        <Text>
          {'Below divider'}
        </Text>
      </View>
    )
  },
}

const styles = StyleSheet.create({
  horizontalContainer: {
    width: 300,
  },
  verticalContainer: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 100,
  },
})

export { CustomColor, Horizontal, Vertical }
