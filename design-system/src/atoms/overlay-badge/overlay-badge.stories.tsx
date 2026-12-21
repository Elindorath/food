import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { OverlayBadge } from './overlay-badge'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: OverlayBadge,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/OverlayBadge',
} satisfies Meta<typeof OverlayBadge>

export default meta

type Story = StoryObj<typeof OverlayBadge>

const styles = StyleSheet.create((theme) => {
  return {
    photo: {
      backgroundColor: theme.colors.background.primary,
      flexDirection: 'row',
      gap: 8,
      padding: 16,
    },
  }
})

const Category: Story = {
  args: {
    children: 'Dessert',
  },
  render: ({ children, ...args }) => {
    return (
      <View style={styles.photo}>
        <OverlayBadge {...args}>
          {children}
        </OverlayBadge>
      </View>
    )
  },
}

const RatingBadge = () => {
  const { theme } = useUnistyles()

  return (
    <View style={styles.photo}>
      <OverlayBadge icon="star" iconColor={theme.colors.icon.warning} iconFilled>
        {'4,8'}
      </OverlayBadge>
    </View>
  )
}

const Rating: Story = {
  render: () => {
    return <RatingBadge />
  },
}

export { Category, Rating }
