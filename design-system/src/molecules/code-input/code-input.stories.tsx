import { useState } from 'react'

import { CodeInput } from './code-input'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: CodeInput,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/CodeInput',
} satisfies Meta<typeof CodeInput>

export default meta

type Story = StoryObj<typeof CodeInput>

const Empty: Story = {
  args: {
    value: '',
  },
}

const PartialStory: Story = {
  args: {
    value: '482',
  },
}

const Filled: Story = {
  args: {
    value: '482913',
  },
}

const WithError: Story = {
  args: {
    error: 'Code incorrect. Il vous reste 2 essais.',
    value: '482913',
  },
}

const InteractiveCodeInput = () => {
  const [value, setValue] = useState('')

  return <CodeInput onChangeText={setValue} value={value} />
}

const Interactive: Story = {
  render: () => {
    return <InteractiveCodeInput />
  },
}

export { Empty, Filled, Interactive, PartialStory as Partial, WithError }
