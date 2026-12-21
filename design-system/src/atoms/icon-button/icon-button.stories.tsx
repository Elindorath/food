import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { IconButton } from './icon-button'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    disabled: {
      control: 'boolean',
    },
    variant: {
      control: 'select',
      options: ['ghost', 'secondary', 'primary', 'frost'],
    },
  },
  component: IconButton,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/IconButton',
} satisfies Meta<typeof IconButton>

export default meta

type Story = StoryObj<typeof IconButton>

const Ghost: Story = {
  args: {
    accessibilityLabel: 'Fermer',
    icon: 'x',
    variant: 'ghost',
  },
}

const Secondary: Story = {
  args: {
    accessibilityLabel: 'Ajouter',
    icon: 'plus',
    variant: 'secondary',
  },
}

const Primary: Story = {
  args: {
    accessibilityLabel: 'Ajouter',
    icon: 'plus',
    variant: 'primary',
  },
}

const Disabled: Story = {
  args: {
    accessibilityLabel: 'Ajouter',
    disabled: true,
    icon: 'plus',
    variant: 'secondary',
  },
}

const styles = StyleSheet.create((theme) => {
  return {
    photo: {
      backgroundColor: theme.colors.background.primary,
      padding: 16,
    },
  }
})

const Frost: Story = {
  args: {
    accessibilityLabel: 'Retour',
    icon: 'chevronLeft',
    variant: 'frost',
  },
  render: (args) => {
    return (
      <View style={styles.photo}>
        <IconButton {...args} />
      </View>
    )
  },
}

export { Disabled, Frost, Ghost, Primary, Secondary }
