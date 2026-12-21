import { useState } from 'react'

import type { IconName } from '../../tokens/icons/icons'

import { TabBar } from './tab-bar'
import { TabBarItem } from './tab-bar-item'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: TabBar,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  title: 'Organisms/TabBar',
} satisfies Meta<typeof TabBar>

export default meta

type Story = StoryObj<typeof TabBar>

const DESTINATIONS: Array<{ icon: IconName; key: string; label: string; }> = [
  { icon: 'home', key: 'home', label: 'Accueil' },
  { icon: 'chefHat', key: 'recipes', label: 'Recettes' },
  { icon: 'calendar', key: 'planning', label: 'Planning' },
  { icon: 'shoppingBasket', key: 'shopping', label: 'Courses' },
  { icon: 'package', key: 'stock', label: 'Stock' },
]

const InteractiveTabBar = ({ bottomInset, count }: { readonly count: number; readonly bottomInset?: number; }) => {
  const [active, setActive] = useState('home')

  return (
    <TabBar bottomInset={bottomInset}>
      {
        DESTINATIONS.slice(0, count).map((destination) => {
          return (
            <TabBarItem
              active={destination.key === active}
              icon={destination.icon}
              key={destination.key}
              label={destination.label}
              onPress={
                () => {
                  setActive(destination.key)
                }
              }
            />
          )
        })
      }
    </TabBar>
  )
}

const FiveTabs: Story = {
  render: () => {
    return <InteractiveTabBar count={5} />
  },
}

const ThreeTabs: Story = {
  render: () => {
    return <InteractiveTabBar count={3} />
  },
}

const WithSafeArea: Story = {
  render: () => {
    return <InteractiveTabBar bottomInset={34} count={5} />
  },
}

export { FiveTabs, ThreeTabs, WithSafeArea }
