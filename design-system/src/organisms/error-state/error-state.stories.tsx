import { fn } from 'storybook/test'

import { ErrorState } from './error-state'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    message: {
      control: 'text',
    },
    retryLabel: {
      control: 'text',
    },
    title: {
      control: 'text',
    },
  },
  component: ErrorState,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Organisms/ErrorState',
} satisfies Meta<typeof ErrorState>

export default meta

type Story = StoryObj<typeof ErrorState>

const Default: Story = {
  args: {
    message: 'Vérifiez votre connexion, puis réessayez.',
    title: 'Une erreur est survenue',
  },
  parameters: {
    layout: 'padded',
  },
}

const WithRetry: Story = {
  args: {
    message: 'Vérifiez votre connexion, puis réessayez.',
    onRetry: fn<() => void>(),
    title: 'Impossible de charger vos recettes',
  },
  parameters: {
    layout: 'padded',
  },
}

const CustomTitle: Story = {
  args: {
    message: 'La recherche demande une connexion. Vérifiez votre réseau, puis réessayez.',
    onRetry: fn<() => void>(),
    retryLabel: 'Relancer',
    title: 'Recherche indisponible',
  },
  parameters: {
    layout: 'padded',
  },
}

const WithoutRetry: Story = {
  args: {
    message: 'Cette opération est impossible pour le moment.',
    title: 'Erreur',
  },
  parameters: {
    layout: 'padded',
  },
}

export { CustomTitle, Default, WithoutRetry, WithRetry }
