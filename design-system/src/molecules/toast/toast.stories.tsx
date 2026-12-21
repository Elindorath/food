import { fn } from 'storybook/test'

import { Toast } from './toast'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    variant: {
      control: 'select',
      options: ['info', 'success', 'warning', 'error'],
    },
  },
  component: Toast,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/Toast',
} satisfies Meta<typeof Toast>

export default meta

type Story = StoryObj<typeof Toast>

const Success: Story = {
  args: {
    message: 'Recette enregistrée.',
    variant: 'success',
  },
}

const WithAction: Story = {
  args: {
    action: { label: 'Annuler', onPress: fn<() => void>() },
    message: 'Article retiré de la liste.',
    variant: 'info',
  },
}

const ErrorStory: Story = {
  args: {
    message: 'Impossible d’enregistrer la recette.',
    variant: 'error',
  },
}

export { ErrorStory as Error, Success, WithAction }
