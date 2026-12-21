import { useState } from 'react'
import { View } from 'react-native'
import { fn } from 'storybook/test'

import { ChecklistItem } from './checklist-item'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    checked: {
      control: 'boolean',
    },
    showDivider: {
      control: 'boolean',
    },
  },
  component: ChecklistItem,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/ChecklistItem',
} satisfies Meta<typeof ChecklistItem>

export default meta

type Story = StoryObj<typeof ChecklistItem>

const Default: Story = {
  args: {
    caption: '10 min',
    checked: false,
    children: 'Préchauffer le four à 180 °C.',
  },
}

const Checked: Story = {
  args: {
    caption: '10 min',
    checked: true,
    children: 'Préchauffer le four à 180 °C.',
  },
}

const WithValue: Story = {
  args: {
    caption: 'Rayon frais',
    checked: false,
    children: 'Beurre doux',
    showDivider: true,
    value: '125 g',
  },
}

const WithLongPress: Story = {
  args: {
    caption: 'Pour : Ratatouille',
    checked: false,
    children: 'Tomates',
    longPressAction: { label: 'Modifier', onPress: fn<() => void>() },
    value: '6',
  },
}

const STEPS = [
  'Préchauffer le four à 180 °C.',
  'Mélanger la farine, le sucre et les œufs.',
  'Verser dans le moule et enfourner 25 min.',
]

const InteractiveSteps = () => {
  const [done, setDone] = useState<string[]>([STEPS[0]])

  const toggle = (step: string, isChecked: boolean) => {
    setDone((current) => {
      return isChecked
        ? [...current, step]
        : current.filter((item) => {
            return item !== step
          })
    })
  }

  return (
    <View>
      {
        STEPS.map((step) => {
          return (
            <ChecklistItem
              checked={done.includes(step)}
              key={step}
              onChange={
                (checked) => {
                  toggle(step, checked)
                }
              }
            >
              {step}
            </ChecklistItem>
          )
        })
      }
    </View>
  )
}

const Interactive: Story = {
  render: () => {
    return <InteractiveSteps />
  },
}

export { Checked, Default, Interactive, WithLongPress, WithValue }
