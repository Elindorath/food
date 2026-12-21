import { TabBar, TabBarItem } from '@food/design-system'

import type { TabParameterList } from '../types'

import type { TabBarItemProps } from '@food/design-system'
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs'

const TAB_ICONS: { [Route in keyof TabParameterList]: TabBarItemProps['icon'] } = {
  home: 'home',
  inventory: 'package',
  planning: 'calendar',
  recipes: 'chefHat',
  shoppingList: 'shoppingBasket',
}

/** Design-system TabBar driven by the tab navigator; each label is its screen's `title`. */
export const AppTabBar = ({ descriptors, insets, navigation, state }: BottomTabBarProps) => {
  return (
    <TabBar bottomInset={insets.bottom}>
      {
        state.routes.map((route, index) => {
          const isFocused = state.index === index

          return (
            <TabBarItem
              active={isFocused}
              // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The tab navigator only renders the routes of TabParameterList
              icon={TAB_ICONS[route.name as keyof TabParameterList]}
              key={route.key}
              label={descriptors[route.key].options.title ?? route.name}
              onPress={
                () => {
                  const event = navigation.emit({ canPreventDefault: true, target: route.key, type: 'tabPress' })

                  if (!isFocused && !event.defaultPrevented) {
                    navigation.navigate(route.name, route.params)
                  }
                }
              }
            />
          )
        })
      }
    </TabBar>
  )
}
