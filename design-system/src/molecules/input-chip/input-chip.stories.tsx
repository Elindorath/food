import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { InputChip } from './input-chip'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    tone: {
      control: 'select',
      options: ['include', 'exclude'],
    },
  },
  component: InputChip,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/InputChip',
} satisfies Meta<typeof InputChip>

export default meta

type Story = StoryObj<typeof InputChip>

const Include: Story = {
  args: {
    children: 'Tomate',
  },
}

const ExcludeStory: Story = {
  args: {
    children: 'Sans arachide',
    tone: 'exclude',
  },
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
})

const RemovableChips = () => {
  const [chips, setChips] = useState(['Tomate', 'Basilic', 'Mozzarella'])

  const remove = (chip: string) => {
    setChips((current) => {
      return current.filter((item) => {
        return item !== chip
      })
    })
  }

  return (
    <View style={styles.row}>
      {
        chips.map((chip) => {
          return (
            <InputChip
              key={chip}
              onRemove={
                () => {
                  remove(chip)
                }
              }
            >
              {chip}
            </InputChip>
          )
        })
      }
    </View>
  )
}

const Removable: Story = {
  render: () => {
    return <RemovableChips />
  },
}

export { ExcludeStory as Exclude, Include, Removable }
