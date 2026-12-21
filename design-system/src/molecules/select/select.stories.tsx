import { Select } from './select'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    disabled: {
      control: 'boolean',
    },
    open: {
      control: 'boolean',
    },
  },
  component: Select,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/Select',
} satisfies Meta<typeof Select>

export default meta

type Story = StoryObj<typeof Select>

const Placeholder: Story = {
  args: {
    label: 'Unité',
    placeholder: 'Choisir une unité',
  },
}

const Filled: Story = {
  args: {
    helperText: 'Unité de la quantité',
    label: 'Unité',
    value: 'Grammes',
  },
}

const Open: Story = {
  args: {
    label: 'Unité',
    open: true,
    value: 'Grammes',
  },
}

const WithError: Story = {
  args: {
    error: 'Choisissez une unité',
    label: 'Unité',
    placeholder: 'Choisir une unité',
  },
}

const Disabled: Story = {
  args: {
    disabled: true,
    label: 'Unité',
    value: 'Grammes',
  },
}

export { Disabled, Filled, Open, Placeholder, WithError }
