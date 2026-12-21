import { DayCell } from './day-cell'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    selected: {
      control: 'boolean',
    },
  },
  component: DayCell,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/DayCell',
} satisfies Meta<typeof DayCell>

export default meta

type Story = StoryObj<typeof DayCell>

const Default: Story = {
  args: {
    accessibilityLabel: 'vendredi 13 novembre',
    day: 13,
    weekday: 'ven.',
  },
}

const Selected: Story = {
  args: {
    accessibilityLabel: 'vendredi 13 novembre',
    day: 13,
    selected: true,
    weekday: 'ven.',
  },
}

export { Default, Selected }
