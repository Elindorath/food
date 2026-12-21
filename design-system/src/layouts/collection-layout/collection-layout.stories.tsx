import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { fn } from 'storybook/test'

import { Text } from '../../atoms/text/text'
import { FilterButton } from '../../molecules/filter-button/filter-button'
import { Tag } from '../../molecules/tag/tag'

import { CollectionLayout } from './collection-layout'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const styles = StyleSheet.create({
  frame: {
    height: 640,
  },
})

const meta = {
  component: CollectionLayout,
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
  title: 'Layouts/CollectionLayout',
} satisfies Meta<typeof CollectionLayout>

export default meta

type Story = StoryObj<typeof CollectionLayout>

const filters = (
  <>
    <FilterButton count={2} onPress={fn<() => void>()} />
    <Tag onPress={fn<() => void>()}>
      {'Italien'}
    </Tag>
    <Tag onPress={fn<() => void>()}>
      {'Dessert'}
    </Tag>
    <Tag onPress={fn<() => void>()}>
      {'Rapide'}
    </Tag>
  </>
)

const Results: Story = {
  args: {
    children: (
      <>
        <Text variant="body">
          {'Ratatouille'}
        </Text>
        <Text variant="body">
          {'Crêpes'}
        </Text>
        <Text variant="body">
          {'Tarte aux pommes'}
        </Text>
      </>
    ),
    filters,
    header: { rightActions: [{ icon: 'plus', label: 'Nouvelle recette', onPress: fn<() => void>() }], title: 'Mes recettes' },
    search: { placeholder: 'Rechercher...' },
  },
}

const Loading: Story = {
  args: {
    ...Results.args,
    state: 'loading',
  },
}

const Empty: Story = {
  args: {
    ...Results.args,
    empty: {
      actionLabel: 'Créer une recette',
      message: 'Commencez par ajouter votre première recette.',
      onAction: fn<() => void>(),
      title: 'Aucune recette',
    },
    state: 'empty',
  },
}

const WithError: Story = {
  args: {
    ...Results.args,
    error: {
      message: 'Impossible de charger les recettes.',
      onRetry: fn<() => void>(),
      title: 'Une erreur est survenue',
    },
    state: 'error',
  },
}

const WithBack: Story = {
  args: {
    children: <Text variant="body">
      {'Ratatouille'}
    </Text>,
    filters,
    onBack: fn<() => void>(),
    search: { placeholder: 'Rechercher...' },
  },
}

const WithSafeArea: Story = {
  args: {
    ...Results.args,
    bottomInset: 34,
    topInset: 62,
  },
}

export { Empty, Loading, Results, WithBack, WithError, WithSafeArea }
