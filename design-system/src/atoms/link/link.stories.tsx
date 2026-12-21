import { Link } from './link'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    disabled: {
      control: 'boolean',
    },
    size: {
      control: 'select',
      options: ['default', 'small'],
    },
  },
  component: Link,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Link',
} satisfies Meta<typeof Link>

export default meta

type Story = StoryObj<typeof Link>

const Default: Story = {
  args: {
    children: 'Voir tout',
    size: 'default',
  },
}

const Small: Story = {
  args: {
    children: 'Voir tout',
    size: 'small',
  },
}

const Disabled: Story = {
  args: {
    children: 'Voir tout',
    disabled: true,
  },
}

export { Default, Disabled, Small }
