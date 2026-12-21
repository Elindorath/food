import { useState } from 'react'
import { fn } from 'storybook/test'

import { Button } from '../../atoms/button/button'
import { Switch } from '../../atoms/switch/switch'

import { Dialog } from './dialog'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: Dialog,
  parameters: {
    docs: {
      story: {
        height: '400px',
        inline: false,
      },
    },
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  title: 'Organisms/Dialog',
} satisfies Meta<typeof Dialog>

export default meta

type Story = StoryObj<typeof Dialog>

const DeleteRecipe: Story = {
  args: {
    actions: [
      { label: 'Annuler', onPress: fn<() => void>() },
      { label: 'Supprimer', onPress: fn<() => void>(), variant: 'destructive' },
    ],
    message: 'Cette action est définitive. La recette et ses étapes seront supprimées, et elle sera retirée du planning.',
    onDismiss: fn<() => void>(),
    title: 'Supprimer la recette ?',
    visible: true,
  },
}

const QuitCookingDialog = () => {
  const [keepProgress, setKeepProgress] = useState(true)

  return (
    <Dialog
      actions={
        [
          { label: 'Continuer', onPress: fn<() => void>() },
          { label: 'Quitter', onPress: fn<() => void>() },
        ]
      }
      message="Les étapes cochées sont gardées pour la prochaine fois."
      onDismiss={fn<() => void>()}
      title="Quitter le mode cuisine ?"
      visible
    >
      <Switch accessibilityLabel="Garder la progression" onValueChange={setKeepProgress} value={keepProgress} />
    </Dialog>
  )
}

const WithContent: Story = {
  render: () => {
    return <QuitCookingDialog />
  },
}

const InteractiveDialog = () => {
  const [visible, setVisible] = useState(false)

  const close = () => {
    setVisible(false)
  }

  return (
    <>
      <Button
        onPress={
          () => {
            setVisible(true)
          }
        }
      >
        {'Supprimer la recette'}
      </Button>
      <Dialog
        actions={
          [
            { label: 'Annuler', onPress: close },
            { label: 'Supprimer', onPress: close, variant: 'destructive' },
          ]
        }
        message="Cette action est définitive."
        onDismiss={close}
        title="Supprimer la recette ?"
        visible={visible}
      />
    </>
  )
}

const Interactive: Story = {
  render: () => {
    return <InteractiveDialog />
  },
}

export { DeleteRecipe, Interactive, WithContent }
