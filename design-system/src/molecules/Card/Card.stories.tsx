import { Text } from '../../atoms/text/text'

import { Card } from './card'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: Card,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/Card',
} satisfies Meta<typeof Card>

export default meta

type Story = StoryObj<typeof Card>

const Default: Story = {
  args: {
    children: <Text>
      {'Card content'}
    </Text>,
  },
}

const WithMultipleChildren: Story = {
  args: {
    children: (
      <>
        <Text variant="h3">
          {'Card Title'}
        </Text>
        <Text variant="body">
          {'This is the card content with multiple elements.'}
        </Text>
        <Text variant="caption">
          {'Footer text'}
        </Text>
      </>
    ),
  },
}

const WithLongContent: Story = {
  args: {
    children: (
      <>
        <Text variant="h3">
          {'Long Content Card'}
        </Text>
        <Text variant="body">
          {'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor'}
          {'incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud'}
          {'exercitation ullamco laboris.'}
        </Text>
      </>
    ),
  },
  parameters: {
    layout: 'padded',
  },
}

export { Default, WithLongContent, WithMultipleChildren }
