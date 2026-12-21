import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { Spinner } from './spinner'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    color: {
      control: 'color',
    },
    size: {
      control: 'select',
      options: ['small', 'medium', 'large'],
    },
  },
  component: Spinner,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Spinner',
} satisfies Meta<typeof Spinner>

export default meta

type Story = StoryObj<typeof Spinner>

const Small: Story = {
  args: {
    size: 'small',
  },
}

const Medium: Story = {
  args: {
    size: 'medium',
  },
}

const Large: Story = {
  args: {
    size: 'large',
  },
}

const CustomColor: Story = {
  args: {
    color: '#3B82F6',
    size: 'medium',
  },
}

const AllSizes: Story = {
  parameters: {
    layout: 'padded',
  },
  render: () => {
    return (
      <View style={styles.container}>
        <Spinner size="small" />
        <Spinner size="medium" />
        <Spinner size="large" />
      </View>
    )
  },
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 24,
  },
})

export { AllSizes, CustomColor, Large, Medium, Small }
