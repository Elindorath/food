import { useState } from 'react'

import { SegmentedControl } from './segmented-control'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: SegmentedControl,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/SegmentedControl',
} satisfies Meta<typeof SegmentedControl>

export default meta

type Story = StoryObj<typeof SegmentedControl>

const TwoOptions = () => {
  const [value, setValue] = useState<'bought' | 'toBuy'>('toBuy')

  return (
    <SegmentedControl
      accessibilityLabel="Articles"
      onChange={setValue}
      options={
        [
          { label: 'À acheter', value: 'toBuy' },
          { label: 'Achetés', value: 'bought' },
        ]
      }
      value={value}
    />
  )
}

const Two: Story = {
  render: () => {
    return <TwoOptions />
  },
}

const ThreeOptions = () => {
  const [value, setValue] = useState<'day' | 'month' | 'week'>('week')

  return (
    <SegmentedControl
      accessibilityLabel="Période"
      onChange={setValue}
      options={
        [
          { label: 'Jour', value: 'day' },
          { label: 'Semaine', value: 'week' },
          { label: 'Mois', value: 'month' },
        ]
      }
      value={value}
    />
  )
}

const Three: Story = {
  render: () => {
    return <ThreeOptions />
  },
}

export { Three, Two }
