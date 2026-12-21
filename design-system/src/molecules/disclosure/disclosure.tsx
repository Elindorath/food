/**
 * Disclosure component - Collapsible section whose whole header toggles it
 */

import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Divider } from '../../atoms/divider/divider'
import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'

import { styles } from './disclosure.styles'

import type { DisclosureProps } from './disclosure.types'

export const Disclosure = ({
  testID,
  children,
  defaultExpanded = false,
  expanded,
  level = 'h5',
  onExpandedChange,
  showDivider = true,
  summary,
  title,
}: DisclosureProps) => {
  const { theme } = useUnistyles()
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(defaultExpanded)
  const isExpanded = expanded ?? uncontrolledExpanded

  const toggle = () => {
    setUncontrolledExpanded(!isExpanded)
    onExpandedChange?.(!isExpanded)
  }

  return (
    <View style={styles.container} testID={testID}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        onPress={toggle}
        style={
          ({ pressed }) => {
            return styles.header(pressed)
          }
        }
      >
        <View style={styles.title}>
          <Text variant={level}>
            {title}
          </Text>
        </View>
        {
          summary !== undefined
          && (
            <Text textColor="secondary" variant="bodySmall">
              {summary}
            </Text>
          )
        }
        <Icon
          color={theme.colors.icon.default}
          name={isExpanded ? 'chevronUp' : 'chevronDown'}
        />
      </Pressable>
      {
        isExpanded && (
          <View style={styles.content}>
            {children}
          </View>
        )
      }
      {showDivider && <Divider />}
    </View>
  )
}
