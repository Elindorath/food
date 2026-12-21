/**
 * StatGroup component - 2 to 4 key figures side by side
 */

import { Fragment } from 'react'
import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Divider } from '../../atoms/divider/divider'
import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'

import { styles } from './stat-group.styles'

import type { StatGroupProps, StatProps } from './stat-group.types'

const Stat = ({
  accessibilityLabel,
  detail,
  icon,
  label,
  value,
}: StatProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()

  return (
    <View
      accessibilityLabel={accessibilityLabel ?? labels.stat(label, value)}
      style={styles.stat}
      accessible
    >
      <View style={styles.headline}>
        <Icon color={theme.colors.icon.secondary} name={icon} size="small" />
        <Text variant="bodyStrong">
          {value}
        </Text>
      </View>
      <Text align="center" textColor="secondary" variant="caption">
        {label}
      </Text>
      {
        detail !== undefined && (
          <Text align="center" textColor="tertiary" variant="caption">
            {detail}
          </Text>
        )
      }
    </View>
  )
}

const StatGroup = ({ testID, stats }: StatGroupProps) => {
  return (
    <View style={styles.container} testID={testID}>
      {
        stats.map((stat, index) => {
          return (
            <Fragment key={stat.label}>
              {index > 0 && <Divider orientation="vertical" />}
              <Stat {...stat} />
            </Fragment>
          )
        })
      }
    </View>
  )
}

export { Stat, StatGroup }
