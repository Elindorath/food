import { Avatar } from './avatar'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    size: {
      control: 'select',
      options: ['small', 'medium', 'large'],
    },
  },
  component: Avatar,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Avatar',
} satisfies Meta<typeof Avatar>

export default meta

type Story = StoryObj<typeof Avatar>

const Image: Story = {
  args: {
    accessibilityLabel: 'Camille Laurent',
    size: 'large',
    source: { uri: 'https://picsum.photos/id/64/128/128' },
  },
}

const Initials: Story = {
  args: {
    initials: 'CL',
    size: 'medium',
  },
}

const Icon: Story = {
  args: {
    size: 'small',
  },
}

export { Icon, Image, Initials }
