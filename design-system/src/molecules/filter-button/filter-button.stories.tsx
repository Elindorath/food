import { FilterButton } from './filter-button'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    count: {
      control: 'number',
    },
  },
  component: FilterButton,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/FilterButton',
} satisfies Meta<typeof FilterButton>

export default meta

type Story = StoryObj<typeof FilterButton>

const Inactive: Story = {
  args: {},
}

const Active: Story = {
  args: {
    count: 3,
  },
}

export { Active, Inactive }
