import { fn } from 'storybook/test'

import { EmptyState } from './empty-state'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    icon: {
      control: 'text',
    },
    message: {
      control: 'text',
    },
    size: {
      control: 'select',
      options: ['page', 'inline'],
    },
    title: {
      control: 'text',
    },
  },
  component: EmptyState,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Organisms/EmptyState',
} satisfies Meta<typeof EmptyState>

export default meta

type Story = StoryObj<typeof EmptyState>

const Default: Story = {
  args: {
    message: 'Start by adding your first recipe!',
    title: 'No recipes found',
  },
  parameters: {
    layout: 'padded',
  },
}

const WithAction: Story = {
  args: {
    action: { label: 'Add Recipe', onPress: fn<() => void>() },
    message: 'Start by adding your first recipe!',
    title: 'No recipes found',
  },
  parameters: {
    layout: 'padded',
  },
}

const CustomIcon: Story = {
  args: {
    action: { label: 'Clear Filters', onPress: fn<() => void>() },
    icon: 'search',
    message: 'Try adjusting your search criteria',
    title: 'No results',
  },
  parameters: {
    layout: 'padded',
  },
}

const Minimal: Story = {
  args: {
    title: 'Empty',
  },
  parameters: {
    layout: 'padded',
  },
}

const Inline: Story = {
  args: {
    action: { label: 'Clear Filters', onPress: fn<() => void>() },
    icon: 'search',
    message: 'Try adjusting your search criteria',
    size: 'inline',
    title: 'No results',
  },
  parameters: {
    layout: 'padded',
  },
}

export { CustomIcon, Default, Inline, Minimal, WithAction }
