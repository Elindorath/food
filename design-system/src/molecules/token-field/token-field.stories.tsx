import { useState } from 'react'
import { fn } from 'storybook/test'

import type { AutocompleteItem } from '../autocomplete/autocomplete.types'
import { InputChip } from '../input-chip/input-chip'

import { TokenField } from './token-field'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    disabled: {
      control: 'boolean',
    },
  },
  component: TokenField,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/TokenField',
} satisfies Meta<typeof TokenField>

export default meta

type Story = StoryObj<typeof TokenField>

const INGREDIENTS: AutocompleteItem[] = [
  { key: 'tomate-cerise', label: 'Tomate cerise' },
  { key: 'tomates-sechees', label: 'Tomates séchées' },
  { key: 'concentre', label: 'Concentré de tomate' },
  { key: 'basilic', label: 'Basilic' },
  { key: 'mozzarella', label: 'Mozzarella' },
]

const match = (query: string, picked: string[] = []) => {
  return INGREDIENTS.filter((item) => {
    return !picked.includes(item.label) && item.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  })
}

const chips = [
  <InputChip key="tomate">
    {'Tomate'}
  </InputChip>,
  <InputChip key="basilic">
    {'Basilic'}
  </InputChip>,
]

const Default: Story = {
  args: {
    helperText: 'Les recettes contiendront tous ces ingrédients.',
    label: 'Avec ces ingrédients',
    onChangeText: fn<(value: string) => void>(),
    onSelectOption: fn<(option: AutocompleteItem) => void>(),
    options: [],
    placeholder: 'Ajouter un ingrédient',
    tokens: chips,
    value: '',
  },
}

const WithSuggestions: Story = {
  args: {
    label: 'Avec ces ingrédients',
    onChangeText: fn<(value: string) => void>(),
    onSelectOption: fn<(option: AutocompleteItem) => void>(),
    options: match('tom'),
    placeholder: 'Ajouter un ingrédient',
    tokens: chips,
    value: 'tom',
  },
}

const Disabled: Story = {
  args: {
    disabled: true,
    label: 'Avec ces ingrédients',
    onChangeText: fn<(value: string) => void>(),
    onSelectOption: fn<(option: AutocompleteItem) => void>(),
    options: [],
    placeholder: 'Ajouter un ingrédient',
    tokens: chips,
    value: '',
  },
}

const InteractiveTokenField = () => {
  const [value, setValue] = useState('')
  const [picked, setPicked] = useState(['Tomate'])

  const remove = (item: string) => {
    setPicked((current) => {
      return current.filter((other) => {
        return other !== item
      })
    })
  }

  return (
    <TokenField
      label="Avec ces ingrédients"
      onChangeText={setValue}
      onSelectOption={
        (option) => {
          setPicked((current) => {
            return [...current, option.label]
          })
          setValue('')
        }
      }
      options={match(value, picked)}
      placeholder="Ajouter un ingrédient"
      tokens={
        picked.map((item) => {
          return (
            <InputChip
              key={item}
              onRemove={
                () => {
                  remove(item)
                }
              }
            >
              {item}
            </InputChip>
          )
        })
      }
      value={value}
    />
  )
}

const Interactive: Story = {
  render: () => {
    return <InteractiveTokenField />
  },
}

export { Default, Disabled, Interactive, WithSuggestions }
