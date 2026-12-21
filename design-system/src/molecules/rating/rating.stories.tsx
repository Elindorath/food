import { useState } from 'react'

import { Rating } from './rating'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    glyph: {
      control: 'select',
      options: ['star', 'chefHat'],
    },
    size: {
      control: 'select',
      options: ['small', 'medium', 'large'],
    },
    value: {
      control: { max: 5, min: 0, step: 0.5, type: 'range' },
    },
  },
  component: Rating,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/Rating',
} satisfies Meta<typeof Rating>

export default meta

type Story = StoryObj<typeof Rating>

const Stars: Story = {
  args: {
    label: '4,5',
    size: 'small',
    value: 4.5,
  },
}

const Difficulty: Story = {
  args: {
    accessibilityLabel: 'Difficulté : 2 sur 5',
    glyph: 'chefHat',
    label: '2/5',
    size: 'medium',
    value: 2,
  },
}

const RatingInput = () => {
  const [value, setValue] = useState(3)

  return <Rating accessibilityLabel="Votre note" onChange={setValue} size="large" value={value} />
}

const Input: Story = {
  render: () => {
    return <RatingInput />
  },
}

export { Difficulty, Input, Stars }
