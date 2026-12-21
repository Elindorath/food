import { View } from 'react-native'
import { fn } from 'storybook/test'

import { ListItem } from './list-item'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: ListItem,
  tags: ['autodocs'],
  title: 'Molecules/ListItem',
} satisfies Meta<typeof ListItem>

export default meta

type Story = StoryObj<typeof ListItem>

const Default: Story = {
  args: {
    children: 'Farine',
    suffix: 'g',
    value: '200',
  },
}

const WithCaption: Story = {
  args: {
    caption: 'Manque 75 g',
    children: 'Beurre',
    showCaptionIcon: true,
    suffix: 'g',
    tone: 'warning',
    value: '125',
  },
}

const Navigation: Story = {
  args: {
    children: 'Modifier la recette',
    leadingIcon: 'pencil',
    onPress: fn<() => void>(),
    trailingIcon: 'chevronRight',
  },
}

const SelectedOption: Story = {
  args: {
    children: 'Grammes',
    onPress: fn<() => void>(),
    trailingIcon: 'check',
  },
}

const WithSwitch: Story = {
  args: {
    caption: 'Un résumé par jour des articles qui arrivent à leur date.',
    children: 'Rappel de péremption',
    toggle: { onValueChange: fn<(isOn: boolean) => void>(), value: true },
  },
}

const Destructive: Story = {
  args: {
    children: 'Supprimer la recette',
    destructive: true,
    leadingIcon: 'trash2',
    onPress: fn<() => void>(),
  },
}

const List: Story = {
  render: () => {
    return (
      <View>
        <ListItem caption="En stock" suffix="g" tone="success" value="200" showCaptionIcon showDivider>
          {'Farine'}
        </ListItem>
        <ListItem caption="Il en reste 1" tone="warning" value="3" showCaptionIcon showDivider>
          {'Œufs'}
        </ListItem>
        <ListItem caption="Pas dans le stock" suffix="cl" value="50" showCaptionIcon>
          {'Lait'}
        </ListItem>
      </View>
    )
  },
}

export { Default, Destructive, List, Navigation, SelectedOption, WithCaption, WithSwitch }
