import { ScrollView, Text as RNText, View as RNView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { colors } from '../colors/colors'
import { spacing } from '../spacing/spacing'
import { typography } from '../typography/typography'

import { elevation } from './elevation'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

import type { Elevation } from './elevation'

type ElevationCardProps = {
  readonly elevation: Elevation[keyof Elevation];
  readonly name: string;
}

const ElevationCard = ({ name, elevation: value }: ElevationCardProps) => {
  const description = getElevationDescription(value)

  return (
    <RNView style={[styles.card, value]}>
      <RNText style={styles.cardName}>
        {name}
      </RNText>
      <RNText numberOfLines={2} style={styles.cardDescription}>
        {description}
      </RNText>
    </RNView>
  )
}

const ElevationPalette = () => {
  const entries = Object.entries(elevation)

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      style={styles.scroll}
    >
      <RNText style={styles.title}>
        {'Elevations'}
      </RNText>
      <RNView style={styles.grid}>
        {
          entries.map(([name, value]) => {
            return <ElevationCard elevation={value} key={name} name={name} />
          })
        }
      </RNView>
    </ScrollView>
  )
}

function getElevationDescription(value: Elevation[keyof Elevation]): string {
  if (value.boxShadow !== undefined) {
    return value.boxShadow
  }

  if (value.elevation !== undefined) {
    return `elevation: ${value.elevation}`
  }

  return `offset: ${value.shadowOffset.width},${value.shadowOffset.height} · opacity: ${value.shadowOpacity} · radius: ${value.shadowRadius}`
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.neutral['50'],
    borderRadius: spacing['2'],
    minHeight: 100,
    padding: spacing['4'],
  },
  cardDescription: {
    fontSize: typography.caption.fontSize,
    marginTop: spacing['1'],
  },
  cardName: {
    fontFamily: typography.h4.fontFamily,
    fontSize: typography.bodySmall.fontSize,
    textTransform: 'uppercase',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['6'],
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing['6'],
    paddingBottom: spacing['12'],
  },
  title: {
    fontFamily: typography.h1.fontFamily,
    fontSize: typography.h3.fontSize,
    marginBottom: spacing['6'],
  },
})

const meta = {
  component: ElevationPalette,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Tokens/Elevations',
} satisfies Meta<typeof ElevationPalette>

export default meta

type Story = StoryObj<typeof ElevationPalette>

export const Palette: Story = {}
