import { useState } from 'react'

import { Slider } from './slider'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: Slider,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/Slider',
} satisfies Meta<typeof Slider>

export default meta

type Story = StoryObj<typeof Slider>

const kilocalories = (value: number) => {
  return `${value} kilocalories`
}

const minutes = (value: number) => {
  return `${value} minutes`
}

const Single: Story = {
  args: {
    formatValue: minutes,
    label: 'Temps total',
    max: 180,
    maxLabel: '180 min',
    min: 5,
    minLabel: '5 min',
    step: 5,
    value: 45,
    valueText: '≤ 45 min',
  },
}

const Range: Story = {
  args: {
    formatValue: kilocalories,
    label: 'Calories',
    max: 1_500,
    maxLabel: '1 500 kcal',
    min: 0,
    minLabel: '0 kcal',
    range: true,
    step: 50,
    value: [300, 700],
    valueText: '300 – 700 kcal',
  },
}

const Disabled: Story = {
  args: {
    disabled: true,
    label: 'Temps total',
    max: 180,
    maxLabel: '180 min',
    min: 5,
    minLabel: '5 min',
    step: 5,
    value: 45,
    valueText: '≤ 45 min',
  },
}

const InteractiveSingle = () => {
  const [value, setValue] = useState(45)

  return (
    <Slider
      formatValue={minutes}
      label="Temps total"
      max={180}
      maxLabel="180 min"
      min={5}
      minLabel="5 min"
      onChange={setValue}
      step={5}
      value={value}
      valueText={`≤ ${value} min`}
    />
  )
}

const InteractiveSingleStory: Story = {
  name: 'Interactive single',
  render: () => {
    return <InteractiveSingle />
  },
}

const InteractiveRange = () => {
  const [value, setValue] = useState<[number, number]>([300, 700])

  return (
    <Slider
      formatValue={kilocalories}
      label="Calories"
      max={1_500}
      maxLabel="1 500 kcal"
      min={0}
      minLabel="0 kcal"
      onChange={setValue}
      step={50}
      value={value}
      valueText={`${value[0]} – ${value[1]} kcal`}
      range
    />
  )
}

const InteractiveRangeStory: Story = {
  name: 'Interactive range',
  render: () => {
    return <InteractiveRange />
  },
}

export { Disabled, InteractiveRangeStory, InteractiveSingleStory, Range, Single }
