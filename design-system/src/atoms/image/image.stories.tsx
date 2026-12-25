import { Image } from './image'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    ratio: {
      control: 'select',
      options: ['16:9', '4:3', '1:1', 'fill'],
    },
    rounded: {
      control: 'boolean',
    },
  },
  component: Image,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Atoms/Image',
} satisfies Meta<typeof Image>

export default meta

type Story = StoryObj<typeof Image>

const Default: Story = {
  args: {
    accessibilityLabel: 'Légumes sur une planche',
    ratio: '16:9',
    source: { uri: 'https://picsum.photos/id/292/800/450' },
  },
}

const Square: Story = {
  args: {
    accessibilityLabel: 'Légumes sur une planche',
    ratio: '1:1',
    source: { uri: 'https://picsum.photos/id/292/600/600' },
  },
}

const ErrorStory: Story = {
  args: {
    accessibilityLabel: 'Photo indisponible',
    ratio: '4:3',
    source: { uri: 'https://invalid.example/missing.jpg' },
  },
}

export { Default, ErrorStory as Error, Square }
