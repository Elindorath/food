import { Text } from './text'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    textColor: {
      control: 'select',
      options: ['primary', 'secondary', 'tertiary', 'success', 'error', 'warning', 'info', 'link'],
    },
    variant: {
      control: 'select',
      options: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'body', 'caption', 'label'],
    },
  },
  component: Text,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Text',
} satisfies Meta<typeof Text>

export default meta

type Story = StoryObj<typeof Text>

const H1: Story = {
  name: 'H1',
  args: {
    children: 'Heading 1',
    variant: 'h1',
  },
}

const H2: Story = {
  name: 'H2',
  args: {
    children: 'Heading 2',
    variant: 'h2',
  },
}

const H3: Story = {
  name: 'H3',
  args: {
    children: 'Heading 3',
    variant: 'h3',
  },
}

const Body: Story = {
  args: {
    children: 'Body text - Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    variant: 'body',
  },
}

const Caption: Story = {
  args: {
    children: 'Caption text',
    variant: 'caption',
  },
}

const Label: Story = {
  args: {
    children: 'Label text',
    variant: 'label',
  },
}

const WithTextColor: Story = {
  args: {
    children: 'Text with a theme color',
    textColor: 'link',
    variant: 'body',
  },
}

const AllVariants: Story = {
  parameters: {
    layout: 'padded',
  },
  render: () => {
    return (
      <>
        <Text variant="h1">
          {'Heading 1'}
        </Text>
        <Text variant="h2">
          {'Heading 2'}
        </Text>
        <Text variant="h3">
          {'Heading 3'}
        </Text>
        <Text variant="h4">
          {'Heading 4'}
        </Text>
        <Text variant="h5">
          {'Heading 5'}
        </Text>
        <Text variant="h6">
          {'Heading 6'}
        </Text>
        <Text variant="body">
          {'Body text'}
        </Text>
        <Text variant="caption">
          {'Caption text'}
        </Text>
        <Text variant="label">
          {'Label text'}
        </Text>
      </>
    )
  },
}

export { AllVariants, Body, Caption, H1, H2, H3, Label, WithTextColor }
