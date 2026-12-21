import { useState } from 'react'

import { Stepper } from './stepper'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    disabled: {
      control: 'boolean',
    },
  },
  component: Stepper,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/Stepper',
} satisfies Meta<typeof Stepper>

export default meta

type Story = StoryObj<typeof Stepper>

const Default: Story = {
  args: {
    label: 'Portions',
    max: 12,
    min: 1,
    suffix: 'pers.',
    value: 4,
  },
}

const AtMinimum: Story = {
  args: {
    label: 'Portions',
    max: 12,
    min: 1,
    suffix: 'pers.',
    value: 1,
  },
}

const AtMaximum: Story = {
  args: {
    label: 'Portions',
    max: 12,
    min: 1,
    suffix: 'pers.',
    value: 12,
  },
}

const Disabled: Story = {
  args: {
    disabled: true,
    label: 'Portions',
    suffix: 'pers.',
    value: 4,
  },
}

const InteractiveStepper = () => {
  const [value, setValue] = useState(4)

  return <Stepper label="Portions" max={12} min={1} onChange={setValue} suffix="pers." value={value} />
}

const Interactive: Story = {
  render: () => {
    return <InteractiveStepper />
  },
}

export { AtMaximum, AtMinimum, Default, Disabled, Interactive }
