import { fn } from 'storybook/test'

import { Banner } from './banner'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    variant: {
      control: 'select',
      options: ['info', 'success', 'warning', 'error'],
    },
  },
  component: Banner,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/Banner',
} satisfies Meta<typeof Banner>

export default meta

type Story = StoryObj<typeof Banner>

const Info: Story = {
  args: {
    message: 'Laissez reposer la pâte 30 minutes au frais avant de l’étaler.',
    onClose: fn<() => void>(),
    title: 'Astuce du chef',
    variant: 'info',
  },
}

const Warning: Story = {
  args: {
    action: { label: 'Voir le stock', onPress: fn<() => void>() },
    message: '3 ingrédients expirent dans les 3 jours.',
    variant: 'warning',
  },
}

const ErrorStory: Story = {
  args: {
    message: 'Vos changements sont enregistrés sur cet apparel.',
    title: 'Synchronisation impossible',
    variant: 'error',
  },
}

const Success: Story = {
  args: {
    message: 'Liste de courses à jour.',
    onClose: fn<() => void>(),
    variant: 'success',
  },
}

export { ErrorStory as Error, Info, Success, Warning }
