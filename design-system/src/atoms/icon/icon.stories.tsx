import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { iconNames } from '../../tokens/icons/icons'

import { Icon } from './icon'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    name: {
      control: 'select',
      options: iconNames,
    },
    color: {
      control: 'color',
    },
    size: {
      control: 'select',
      options: ['small', 'medium', 'large', 'xlarge'],
    },
  },
  component: Icon,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Icon',
} satisfies Meta<typeof Icon>

export default meta

type Story = StoryObj<typeof Icon>

const Small: Story = {
  args: {
    name: 'user',
    size: 'small',
  },
}

const Medium: Story = {
  args: {
    name: 'user',
    size: 'medium',
  },
}

const Large: Story = {
  args: {
    name: 'user',
    size: 'large',
  },
}

const XLarge: Story = {
  args: {
    name: 'user',
    size: 'xlarge',
  },
}

const CustomColor: Story = {
  args: {
    name: 'user',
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
        <Icon name="user" size="small" />
        <Icon name="user" size="medium" />
        <Icon name="user" size="large" />
        <Icon name="user" size="xlarge" />
      </View>
    )
  },
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 16,
  },
})

export { AllSizes, CustomColor, Large, Medium, Small, XLarge }
