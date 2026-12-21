import { ScrollView, Text as RNText, View as RNView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../spacing/spacing'
import { typography } from '../typography/typography'

import { colors } from './colors'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const SHADE_ORDER = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const

type ColorGroupProps = {
  readonly groupName: string;
  readonly shades: { [shade: number]: string; };
}

type ColorSwatchProps = {
  readonly hex: string;
  readonly name: string;
}

const ColorGroup = ({ groupName, shades }: ColorGroupProps) => {
  return (
    <RNView style={styles.group}>
      <RNText style={styles.groupTitle}>
        {groupName}
      </RNText>
      <RNView style={styles.swatchRow}>
        {
          SHADE_ORDER.map((shade) => {
            return (
              <ColorSwatch
                hex={shades[shade]}
                key={shade}
                name={String(shade)}
              />
            )
          })
        }
      </RNView>
    </RNView>
  )
}

const ColorPalette = () => {
  const groups = Object.entries(colors)

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      style={styles.scroll}
    >
      <RNText style={styles.title}>
        {'Colors palette'}
      </RNText>
      {
        groups.map(([name, shadeMap]) => {
          return <ColorGroup groupName={name} key={name} shades={shadeMap} />
        })
      }
    </ScrollView>
  )
}

const ColorSwatch = ({ name, hex }: ColorSwatchProps) => {
  const textColor = getContrastColor(hex)

  return (
    <RNView style={[styles.swatch, { backgroundColor: hex }]}>
      <RNText style={[styles.swatchLabel, { color: textColor }]}>
        {name}
      </RNText>
      <RNText style={[styles.swatchHex, { color: textColor }]}>
        {hex}
      </RNText>
    </RNView>
  )
}

function getContrastColor(hex: string): string {
  return getLuminance(hex) > 0.5 ? colors.neutral['900'] : colors.neutral['50']
}

function getLuminance(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255

  return (0.299 * r) + (0.587 * g) + (0.114 * b)
}

const styles = StyleSheet.create({
  group: {
    marginBottom: spacing['6'],
  },
  groupTitle: {
    fontFamily: typography.h4.fontFamily,
    fontSize: typography.h4.fontSize,
    marginBottom: spacing['3'],
    textTransform: 'capitalize',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing['6'],
    paddingBottom: spacing['12'],
  },
  swatch: {
    borderRadius: spacing['2'],
    justifyContent: 'flex-end',
    minHeight: 72,
    minWidth: 100,
    padding: spacing['3'],
  },
  swatchHex: {
    fontSize: typography.caption.fontSize,
  },
  swatchLabel: {
    fontFamily: typography.h4.fontFamily,
    fontSize: typography.caption.fontSize,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['3'],
  },
  title: {
    fontFamily: typography.h1.fontFamily,
    fontSize: typography.h3.fontSize,
    marginBottom: spacing['6'],
  },
})

const meta = {
  component: ColorPalette,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Tokens/Colors',
} satisfies Meta<typeof ColorPalette>

export default meta

type Story = StoryObj<typeof ColorPalette>

export const Palette: Story = {}
