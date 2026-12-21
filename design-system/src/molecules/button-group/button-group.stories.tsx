import { fn } from 'storybook/test'

import { ButtonGroup } from './button-group'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    fullWidth: {
      control: 'boolean',
    },
    size: {
      control: 'select',
      options: ['small', 'medium', 'large'],
    },
  },
  component: ButtonGroup,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/ButtonGroup',
} satisfies Meta<typeof ButtonGroup>

export default meta

type Story = StoryObj<typeof ButtonGroup>

const Default: Story = {
  args: {
    buttons: [
      { label: 'Cancel', onPress: fn<() => void>() },
      { label: 'Save', onPress: fn<() => void>() },
    ],
  },
  parameters: {
    layout: 'padded',
  },
}

const ThreeButtons: Story = {
  args: {
    buttons: [
      { label: 'Previous', onPress: fn<() => void>() },
      { label: 'Next', onPress: fn<() => void>() },
      { label: 'Finish', onPress: fn<() => void>() },
    ],
  },
  parameters: {
    layout: 'padded',
  },
}

const WithDisabled: Story = {
  args: {
    buttons: [
      { label: 'Cancel', onPress: fn<() => void>() },
      { disabled: true, label: 'Save', onPress: fn<() => void>() },
    ],
  },
  parameters: {
    layout: 'padded',
  },
}

const FullWidth: Story = {
  args: {
    buttons: [
      { label: 'Cancel', onPress: fn<() => void>() },
      { label: 'Confirm', onPress: fn<() => void>() },
    ],
    fullWidth: true,
  },
  parameters: {
    layout: 'padded',
  },
}

const Destructive: Story = {
  args: {
    buttons: [
      { label: 'Annuler', onPress: fn<() => void>() },
      { label: 'Supprimer', onPress: fn<() => void>(), variant: 'destructive' },
    ],
  },
  parameters: {
    layout: 'padded',
  },
}

export { Default, Destructive, FullWidth, ThreeButtons, WithDisabled }
