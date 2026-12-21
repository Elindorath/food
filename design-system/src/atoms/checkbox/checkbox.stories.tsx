import { useState } from 'react'

import { Checkbox } from './checkbox'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

import type { CheckboxValue } from './checkbox.types'

const meta = {
  argTypes: {
    checked: {
      control: 'select',
      options: [false, true, 'mixed'],
    },
    disabled: {
      control: 'boolean',
    },
  },
  component: Checkbox,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Checkbox',
} satisfies Meta<typeof Checkbox>

export default meta

type Story = StoryObj<typeof Checkbox>

const Unchecked: Story = {
  args: {
    accessibilityLabel: 'Farine',
    checked: false,
  },
}

const Checked: Story = {
  args: {
    accessibilityLabel: 'Farine',
    checked: true,
  },
}

const Mixed: Story = {
  args: {
    accessibilityLabel: 'Tous les ingrédients',
    checked: 'mixed',
  },
}

const Disabled: Story = {
  args: {
    accessibilityLabel: 'Farine',
    checked: true,
    disabled: true,
  },
}

const InteractiveCheckbox = () => {
  const [checked, setChecked] = useState<CheckboxValue>(false)

  return <Checkbox accessibilityLabel="Farine" checked={checked} onChange={setChecked} />
}

const Interactive: Story = {
  render: () => {
    return <InteractiveCheckbox />
  },
}

export { Checked, Disabled, Interactive, Mixed, Unchecked }
