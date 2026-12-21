import { fn } from 'storybook/test'

import { Header } from './header'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    title: {
      control: 'text',
    },
  },
  component: Header,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  title: 'Organisms/Header',
} satisfies Meta<typeof Header>

export default meta

type Story = StoryObj<typeof Header>

const Simple: Story = {
  args: {
    title: 'Recipes',
  },
}

const WithLeftAction: Story = {
  args: {
    leftActions: [
      {
        icon: 'arrowLeft',
        onPress: fn<() => void>(),
      },
    ],
    title: 'Recipe Details',
  },
}

const WithRightAction: Story = {
  args: {
    rightActions: [
      {
        icon: 'search',
        onPress: fn<() => void>(),
      },
    ],
    title: 'My Recipes',
  },
}

const WithMultipleActions: Story = {
  args: {
    leftActions: [
      {
        icon: 'arrowLeft',
        onPress: fn<() => void>(),
      },
    ],
    rightActions: [
      {
        icon: 'save',
        onPress: fn<() => void>(),
      },
      {
        icon: 'ellipsis',
        onPress: fn<() => void>(),
      },
    ],
    title: 'Recipe Editor',
  },
}

const WithButtonActions: Story = {
  args: {
    leftActions: [
      {
        label: 'Cancel',
        onPress: fn<() => void>(),
      },
    ],
    rightActions: [
      {
        label: 'Save',
        onPress: fn<() => void>(),
      },
    ],
    title: 'Settings',
  },
}

export { Simple, WithButtonActions, WithLeftAction, WithMultipleActions, WithRightAction }
