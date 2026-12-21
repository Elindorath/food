import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { fn } from 'storybook/test'

import { Button } from '../../atoms/button/button'

import { ActionBar } from './action-bar'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: ActionBar,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  title: 'Organisms/ActionBar',
} satisfies Meta<typeof ActionBar>

export default meta

type Story = StoryObj<typeof ActionBar>

const styles = StyleSheet.create({
  main: {
    flex: 1,
  },
})

const actions = (
  <>
    <Button onPress={fn<() => void>()} variant="secondary">
      {'Annuler'}
    </Button>
    <View style={styles.main}>
      <Button onPress={fn<() => void>()} fullWidth>
        {'Enregistrer'}
      </Button>
    </View>
  </>
)

const Default: Story = {
  args: {
    children: actions,
  },
}

const WithMessage: Story = {
  args: {
    children: actions,
    message: '2 champs à corriger',
    onMessageAction: fn<() => void>(),
  },
}

const WithSafeArea: Story = {
  args: {
    bottomInset: 34,
    children: actions,
  },
}

export { Default, WithMessage, WithSafeArea }
