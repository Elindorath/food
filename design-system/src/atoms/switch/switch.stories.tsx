import { useState } from 'react'

import { Switch } from './switch'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    disabled: {
      control: 'boolean',
    },
    value: {
      control: 'boolean',
    },
  },
  component: Switch,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Switch',
} satisfies Meta<typeof Switch>

export default meta

type Story = StoryObj<typeof Switch>

const Off: Story = {
  args: {
    accessibilityLabel: 'Rappels de péremption',
    value: false,
  },
}

const On: Story = {
  args: {
    accessibilityLabel: 'Rappels de péremption',
    value: true,
  },
}

const Disabled: Story = {
  args: {
    accessibilityLabel: 'Rappels de péremption',
    disabled: true,
    value: true,
  },
}

const InteractiveSwitch = () => {
  const [value, setValue] = useState(false)

  return <Switch accessibilityLabel="Rappels de péremption" onValueChange={setValue} value={value} />
}

const Interactive: Story = {
  render: () => {
    return <InteractiveSwitch />
  },
}

export { Disabled, Interactive, Off, On }
