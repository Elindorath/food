import { Button } from './button'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    disabled: {
      control: 'boolean',
    },
    fullWidth: {
      control: 'boolean',
    },
    loading: {
      control: 'boolean',
    },
    size: {
      control: 'select',
      options: ['small', 'medium', 'large'],
    },
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'ghost', 'destructive'],
    },
  },
  component: Button,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Button',
} satisfies Meta<typeof Button>

export default meta

type Story = StoryObj<typeof Button>

const Primary: Story = {
  args: {
    children: 'Button',
    size: 'medium',
    variant: 'primary',
  },
}

const Secondary: Story = {
  args: {
    children: 'Button',
    size: 'medium',
    variant: 'secondary',
  },
}

const Ghost: Story = {
  args: {
    children: 'Button',
    size: 'medium',
    variant: 'ghost',
  },
}

const Destructive: Story = {
  args: {
    children: 'Button',
    size: 'medium',
    variant: 'destructive',
  },
}

const Small: Story = {
  args: {
    children: 'Small Button',
    size: 'small',
    variant: 'primary',
  },
}

const Large: Story = {
  args: {
    children: 'Large Button',
    size: 'large',
    variant: 'primary',
  },
}

const Disabled: Story = {
  args: {
    children: 'Disabled Button',
    disabled: true,
    variant: 'primary',
  },
}

const Loading: Story = {
  args: {
    children: 'Loading Button',
    loading: true,
    variant: 'primary',
  },
}

const FullWidth: Story = {
  args: {
    children: 'Full Width Button',
    fullWidth: true,
    variant: 'primary',
  },
  parameters: {
    layout: 'padded',
  },
}

export { Destructive, Disabled, FullWidth, Ghost, Large, Loading, Primary, Secondary, Small }
