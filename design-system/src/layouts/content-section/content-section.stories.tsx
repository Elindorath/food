import { Text } from '../../atoms/text/text'

import { ContentSection } from './content-section'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  component: ContentSection,
  tags: ['autodocs'],
  title: 'Layouts/ContentSection',
} satisfies Meta<typeof ContentSection>

export default meta

type Story = StoryObj<typeof ContentSection>

const items = (
  <>
    <Text variant="body">
      {'200 g de farine'}
    </Text>
    <Text variant="body">
      {'3 œufs'}
    </Text>
    <Text variant="body">
      {'50 cl de lait'}
    </Text>
  </>
)

const Default: Story = {
  args: {
    children: items,
    title: 'Ingrédients',
  },
}

const WithDivider: Story = {
  args: {
    children: items,
    divider: true,
    title: 'information',
  },
}

const H4Inset: Story = {
  args: {
    children: items,
    inset: true,
    title: 'À consommer bientôt',
    titleLevel: 'h4',
  },
}

export { Default, H4Inset, WithDivider }
