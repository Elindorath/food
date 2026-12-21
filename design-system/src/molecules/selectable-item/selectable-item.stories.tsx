import { useState } from 'react'

import { SelectableItem } from './selectable-item'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    checked: {
      control: 'boolean',
    },
    showCaptionIcon: {
      control: 'boolean',
    },
    showDivider: {
      control: 'boolean',
    },
    tone: {
      control: 'select',
      options: ['neutral', 'success', 'warning'],
    },
  },
  component: SelectableItem,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/SelectableItem',
} satisfies Meta<typeof SelectableItem>

export default meta

type Story = StoryObj<typeof SelectableItem>

const Default: Story = {
  args: {
    caption: 'Reste 750 g',
    checked: false,
    children: 'Farine',
  },
}

const Checked: Story = {
  args: {
    caption: 'Reste 750 g',
    checked: true,
    children: 'Farine',
    value: '−250 g',
  },
}

const InStock: Story = {
  args: {
    caption: 'En stock',
    checked: false,
    children: 'Farine',
    showCaptionIcon: true,
    showDivider: true,
    tone: 'success',
  },
}

const LowStock: Story = {
  args: {
    caption: 'Il en reste 1',
    checked: false,
    children: 'Œufs',
    showCaptionIcon: true,
    showDivider: true,
    tone: 'warning',
  },
}

const InteractiveItem = () => {
  const [checked, setChecked] = useState(false)

  return (
    <SelectableItem caption="Reste 750 g" checked={checked} onChange={setChecked} value="−250 g">
      {'Farine'}
    </SelectableItem>
  )
}

const Interactive: Story = {
  render: () => {
    return <InteractiveItem />
  },
}

export { Checked, Default, InStock, Interactive, LowStock }
