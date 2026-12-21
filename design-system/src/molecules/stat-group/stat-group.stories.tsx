import { StatGroup } from './stat-group'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: StatGroup,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/StatGroup',
} satisfies Meta<typeof StatGroup>

export default meta

type Story = StoryObj<typeof StatGroup>

const Three: Story = {
  args: {
    stats: [
      { accessibilityLabel: 'Temps total : 32 minutes', icon: 'timer', label: 'Temps total', value: '32 min' },
      { icon: 'chefHat', label: 'Difficulté', value: 'Facile' },
      { icon: 'users', label: 'Portions', value: '4' },
    ],
  },
}

const WithDetail: Story = {
  args: {
    stats: [
      { detail: '20 + 12 min', icon: 'timer', label: 'Temps total', value: '32 min' },
      { icon: 'flame', label: 'Par portion', value: '350 kcal' },
    ],
  },
}

export { Three, WithDetail }
