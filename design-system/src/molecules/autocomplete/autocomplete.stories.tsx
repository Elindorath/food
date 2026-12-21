import { useState } from 'react'
import { fn } from 'storybook/test'

import { Text } from '../../atoms/text/text'

import { Autocomplete } from './autocomplete'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

import type { AutocompleteItem } from './autocomplete.types'

const meta = {
  component: Autocomplete,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  title: 'Molecules/Autocomplete',
} satisfies Meta<typeof Autocomplete>

export default meta

type Story = StoryObj<typeof Autocomplete>

const INGREDIENTS: AutocompleteItem[] = [
  { key: 'tomate', label: 'Tomate' },
  { key: 'tomates-cerises', label: 'Tomates cerises' },
  { key: 'tomates-sechees', label: 'Tomates séchées' },
  { key: 'concentre', label: 'Concentré de tomate' },
  { key: 'basilic', label: 'Basilic' },
]

const match = (query: string) => {
  return INGREDIENTS.filter((item) => {
    return item.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  })
}

const Empty: Story = {
  args: {
    onChangeText: fn<(value: string) => void>(),
    onSelectOption: fn<(option: AutocompleteItem) => void>(),
    options: [],
    placeholder: 'Ajouter un ingrédient',
    value: '',
  },
}

const Searching: Story = {
  args: {
    onChangeText: fn<(value: string) => void>(),
    onCreate: fn<(value: string) => void>(),
    onSelectOption: fn<(option: AutocompleteItem) => void>(),
    options: match('tom'),
    placeholder: 'Ajouter un ingrédient',
    value: 'tom',
  },
}

const InteractiveAutocomplete = () => {
  const [value, setValue] = useState('')
  const [added, setAdded] = useState<string[]>([])

  const add = (label: string) => {
    setAdded((current) => {
      return [...current, label]
    })
    setValue('')
  }

  return (
    <>
      <Autocomplete
        onChangeText={setValue}
        onCreate={add}
        onSelectOption={
          (option) => {
            add(option.label)
          }
        }
        options={match(value)}
        placeholder="Ajouter un ingrédient"
        value={value}
      />
      <Text textColor="secondary" variant="bodySmall">
        {`Ajoutés : ${added.join(', ')}`}
      </Text>
    </>
  )
}

const Interactive: Story = {
  render: () => {
    return <InteractiveAutocomplete />
  },
}

export { Empty, Interactive, Searching }
