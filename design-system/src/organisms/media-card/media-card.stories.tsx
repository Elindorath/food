import { fn } from 'storybook/test'

import { Badge } from '../../atoms/badge/badge'
import { Tag } from '../../molecules/tag/tag'

import { MediaCard } from './media-card'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: MediaCard,
  tags: ['autodocs'],
  title: 'Organisms/MediaCard',
} satisfies Meta<typeof MediaCard>

export default meta

type Story = StoryObj<typeof MediaCard>

const Default: Story = {
  args: {
    description: 'Légumes du soleil mijotés doucement, à servir chauds ou froids avec du pain grillé.',
    footer: (
      <>
        <Tag>
          {'Végétarien'}
        </Tag>
        <Tag>
          {'Été'}
        </Tag>
      </>
    ),
    media: {
      accessibilityLabel: 'Plat de ratatouille',
      source: { uri: 'https://picsum.photos/id/292/800/450' },
    },
    meta: (
      <>
        <Badge size="small">
          {'45 min'}
        </Badge>
        <Badge size="small" variant="info">
          {'4 portions'}
        </Badge>
      </>
    ),
    title: 'Ratatouille',
  },
}

const Pressable: Story = {
  args: {
    ...Default.args,
    onPress: fn<() => void>(),
  },
}

const WithoutMedia: Story = {
  args: {
    description: 'La pâte se prépare la veille.',
    meta: <Badge size="small">
      {'20 min'}
    </Badge>,
    title: 'Crêpes',
  },
}

export { Default, Pressable, WithoutMedia }
