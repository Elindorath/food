import { ScrollView, Text as RNText, View as RNView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { colors } from '../colors/colors'
import { spacing } from '../spacing/spacing'

import { typography } from './typography'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

import type { Typography } from './typography'

const SAMPLE_TEXT = 'The quick brown fox jumps over the lazy dog'

type TypographyCardProps = {
  readonly name: string;
  readonly token: Typography[keyof Typography];
}

function getTypographyDescription(token: Typography[keyof Typography]): string {
  return `${token.fontFamily} · ${token.fontSize}/${token.lineHeight}px`
}

const TypographyCard = ({ name, token }: TypographyCardProps) => {
  const description = getTypographyDescription(token)

  return (
    <RNView style={styles.card}>
      <RNView style={styles.cardHeader}>
        <RNText style={styles.cardName}>
          {name}
        </RNText>
        <RNText style={styles.cardDescription}>
          {description}
        </RNText>
      </RNView>
      <RNText numberOfLines={3} style={[styles.sample, token]}>
        {SAMPLE_TEXT}
      </RNText>
    </RNView>
  )
}

const TypographyPalette = () => {
  const entries = Object.entries(typography)

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      style={styles.scroll}
    >
      <RNText style={styles.title}>
        {'Typography'}
      </RNText>
      <RNView style={styles.list}>
        {
          entries.map(([name, token]) => {
            return <TypographyCard key={name} name={name} token={token} />
          })
        }
      </RNView>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.neutral['50'],
    borderRadius: spacing['2'],
    padding: spacing['4'],
  },
  cardDescription: {
    fontSize: typography.caption.fontSize,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing['2'],
  },
  cardName: {
    fontFamily: typography.h4.fontFamily,
    fontSize: typography.caption.fontSize,
    textTransform: 'uppercase',
  },
  list: {
    gap: spacing['6'],
  },
  sample: {
    color: colors.neutral['900'],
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
  component: TypographyPalette,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Tokens/Typography',
} satisfies Meta<typeof TypographyPalette>

export default meta

type Story = StoryObj<typeof TypographyPalette>

export const Palette: Story = {}
