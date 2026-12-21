import { ScrollView, Text as RNText, View as RNView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { colors } from '../colors/colors'
import { typography } from '../typography/typography'

import { spacing } from './spacing'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

type SpacingCardProps = {
  readonly name: string;
  readonly value: number;
}

const SpacingCard = ({ name, value }: SpacingCardProps) => {
  return (
    <RNView style={styles.card}>
      <RNView style={styles.cardHeader}>
        <RNText style={styles.cardName}>
          {name}
        </RNText>
        <RNText style={styles.cardValue}>
          {value}
          {'px'}
        </RNText>
      </RNView>
      <RNView style={styles.barContainer}>
        <RNView style={[styles.bar, { width: value }]} />
      </RNView>
    </RNView>
  )
}

const SpacingPalette = () => {
  const entries = Object.entries(spacing)

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      style={styles.scroll}
    >
      <RNText style={styles.title}>
        {'Spacing'}
      </RNText>
      <RNView style={styles.grid}>
        {
          entries.map(([name, value]) => {
            return <SpacingCard key={name} name={name} value={value} />
          })
        }
      </RNView>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.primary['500'],
    borderRadius: spacing['1'],
    height: spacing['2'],
  },
  barContainer: {
    marginTop: spacing['2'],
    minHeight: spacing['2'],
  },
  card: {
    backgroundColor: colors.neutral['50'],
    borderRadius: spacing['2'],
    minWidth: 120,
    padding: spacing['4'],
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cardName: {
    fontFamily: typography.h4.fontFamily,
    fontSize: typography.bodySmall.fontSize,
    textTransform: 'uppercase',
  },
  cardValue: {
    fontSize: typography.caption.fontSize,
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
  component: SpacingPalette,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Tokens/Spacing',
} satisfies Meta<typeof SpacingPalette>

export default meta

type Story = StoryObj<typeof SpacingPalette>

export const Palette: Story = {}
