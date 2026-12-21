import { fn } from 'storybook/test'

import { SearchBar } from './search-bar'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    placeholder: {
      control: 'text',
    },
  },
  component: SearchBar,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/SearchBar',
} satisfies Meta<typeof SearchBar>

export default meta

type Story = StoryObj<typeof SearchBar>

const Default: Story = {
  args: {
    placeholder: 'Rechercher...',
  },
  parameters: {
    layout: 'padded',
  },
}

const WithValue: Story = {
  args: {
    placeholder: 'Rechercher...',
    value: 'Pasta',
  },
  parameters: {
    layout: 'padded',
  },
}

const CustomPlaceholder: Story = {
  args: {
    placeholder: 'Search recipes...',
  },
  parameters: {
    layout: 'padded',
  },
}

const WithOnSearch: Story = {
  args: {
    onSearch: fn<(query: string) => void>(),
    placeholder: 'Rechercher...',
  },
  parameters: {
    layout: 'padded',
  },
}

export { CustomPlaceholder, Default, WithOnSearch, WithValue }
