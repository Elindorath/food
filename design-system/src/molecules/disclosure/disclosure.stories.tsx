import { Text } from '../../atoms/text/text'

import { Disclosure } from './disclosure'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    level: {
      control: 'select',
      options: ['h5', 'h4'],
    },
    showDivider: {
      control: 'boolean',
    },
  },
  component: Disclosure,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/Disclosure',
} satisfies Meta<typeof Disclosure>

export default meta

type Story = StoryObj<typeof Disclosure>

const content = (
  <Text variant="body">
    {'Calories : 450 kcal · Protéines : 18 g · Glucides : 52 g'}
  </Text>
)

const Collapsed: Story = {
  args: {
    children: content,
    title: 'Nutrition',
  },
}

const Expanded: Story = {
  args: {
    children: content,
    defaultExpanded: true,
    title: 'Nutrition',
  },
}

const WithSummary: Story = {
  args: {
    children: content,
    summary: '2 actifs',
    title: 'Régimes',
  },
}

const LevelH4: Story = {
  args: {
    children: content,
    defaultExpanded: true,
    level: 'h4',
    showDivider: false,
    summary: '8 ingrédients',
    title: 'Ingrédients',
  },
}

export { Collapsed, Expanded, LevelH4, WithSummary }
