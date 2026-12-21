import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { fn } from 'storybook/test'

import { Text } from '../../atoms/text/text'

import { ContentSection } from '../content-section/content-section'

import { ScreenLayout } from './screen-layout'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const styles = StyleSheet.create({
  frame: {
    height: 640,
  },
})

const meta = {
  component: ScreenLayout,
  decorators: [
    (Story) => {
      return (
        <View style={styles.frame}>
          <Story />
        </View>
      )
    },
  ],
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  title: 'Layouts/ScreenLayout',
} satisfies Meta<typeof ScreenLayout>

export default meta

type Story = StoryObj<typeof ScreenLayout>

const content = (
  <>
    <ContentSection title="Ingrédients">
      <Text variant="body">
        {'200 g de farine'}
      </Text>
      <Text variant="body">
        {'3 œufs'}
      </Text>
    </ContentSection>
    <ContentSection title="Étapes">
      <Text variant="body">
        {'Mélanger la farine et les œufs.'}
      </Text>
      <Text variant="body">
        {'Ajouter le lait petit à petit.'}
      </Text>
    </ContentSection>
  </>
)

const Default: Story = {
  args: {
    actions: [
      { label: 'Annuler', onPress: fn<() => void>() },
      { label: 'Enregistrer', onPress: fn<() => void>() },
    ],
    children: content,
    header: { leftActions: [{ icon: 'x', label: 'Fermer', onPress: fn<() => void>() }], title: 'Nouvelle recette' },
  },
}

const EdgeToEdge: Story = {
  args: {
    children: (
      <ContentSection title="Crêpes" titleLevel="h4" inset>
        <Text variant="body">
          {'Contenu collé aux bords, chaque section gère son retrait.'}
        </Text>
      </ContentSection>
    ),
    padding: 'none',
  },
}

const WithSafeArea: Story = {
  args: {
    ...Default.args,
    bottomInset: 34,
    topInset: 62,
  },
}

export { Default, EdgeToEdge, WithSafeArea }
