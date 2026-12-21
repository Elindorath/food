import { SortButton } from './sort-button'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: SortButton,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/SortButton',
} satisfies Meta<typeof SortButton>

export default meta

type Story = StoryObj<typeof SortButton>

const Default: Story = {
  args: {
    value: 'Pertinence',
  },
}

const RecentlyAdded: Story = {
  args: {
    value: 'Ajoutées récemment',
  },
}

export { Default, RecentlyAdded }
