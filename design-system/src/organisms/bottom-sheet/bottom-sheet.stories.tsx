import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { useState } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { fn } from 'storybook/test'

import { Button } from '../../atoms/button/button'
import { Text } from '../../atoms/text/text'
import { SelectableItem } from '../../molecules/selectable-item/selectable-item'

import { BottomSheet } from './bottom-sheet'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'
import type { ViewStyle } from 'react-native'

// GestureHandlerRootView renders this style itself, outside the Unistyles babel transform.
const rootStyle: ViewStyle = { height: 480 }

const meta = {
  component: BottomSheet,
  decorators: [
    (Story) => {
      return (
        <GestureHandlerRootView style={rootStyle}>
          <BottomSheetModalProvider>
            <Story />
          </BottomSheetModalProvider>
        </GestureHandlerRootView>
      )
    },
  ],
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  title: 'Organisms/BottomSheet',
} satisfies Meta<typeof BottomSheet>

export default meta

type Story = StoryObj<typeof BottomSheet>

const Default: Story = {
  args: {
    children: <Text variant="body">
      {'Choisissez une recette pour ce créneau.'}
    </Text>,
    onDismiss: fn<() => void>(),
    title: 'Jeudi 12 · Soir',
    visible: true,
  },
}

const WithActions: Story = {
  args: {
    actions: [
      { label: 'Plus tard', onPress: fn<() => void>() },
      { label: 'Mettre à jour', onPress: fn<() => void>() },
    ],
    children: (
      <>
        <SelectableItem caption="Reste 750 g" onChange={fn<(isChecked: boolean) => void>()} value="−250 g" checked>
          {'Farine'}
        </SelectableItem>
        <SelectableItem caption="Il en reste 1" onChange={fn<(isChecked: boolean) => void>()} tone="warning" value="−3" checked showCaptionIcon>
          {'Œufs'}
        </SelectableItem>
      </>
    ),
    onDismiss: fn<() => void>(),
    showActionsDivider: true,
    showClose: false,
    title: 'Mettre à jour le stock ?',
    visible: true,
  },
}

const WithBack: Story = {
  args: {
    children: <Text variant="body">
      {'Étape de la feuille, avec retour à l’étape précédente.'}
    </Text>,
    onBack: fn<() => void>(),
    onDismiss: fn<() => void>(),
    title: 'Filtres',
    visible: true,
  },
}

const Fill: Story = {
  args: {
    children: <Text variant="body">
      {'Pleine hauteur, quelle que soit la hauteur du contenu.'}
    </Text>,
    fill: true,
    onDismiss: fn<() => void>(),
    title: 'Jeudi 12 · Soir',
    visible: true,
  },
}

const InteractiveBottomSheet = () => {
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
        {'Ouvrir'}
      </Button>
      <BottomSheet
        actions={[{ label: 'Appliquer', onPress: close }]}
        onDismiss={close}
        title="Trier par"
        visible={visible}
      >
        <Text variant="body">
          {'Pertinence, temps total, ajoutées récemment.'}
        </Text>
      </BottomSheet>
    </>
  )
}

const Interactive: Story = {
  render: () => {
    return <InteractiveBottomSheet />
  },
}

export { Default, Fill, Interactive, WithActions, WithBack }
