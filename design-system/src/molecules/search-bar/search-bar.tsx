/**
 * SearchBar component - Input + Icon (recherche)
 */

import { useState } from 'react'
import { TouchableOpacity } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Input } from '../../atoms/input/input'
import { useLabels } from '../../technical/labels/labels'
import { opacity } from '../../tokens/opacity/opacity'
import { spacing } from '../../tokens/spacing/spacing'

import type { SearchBarProps } from './search-bar.types'

export const SearchBar = ({
  onChangeText,
  onSearch,
  placeholder,
  value,
  ...props
}: SearchBarProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()
  const [typed, setTyped] = useState('')
  const searchValue = value ?? typed

  const handleChangeText = (text: string) => {
    setTyped(text)
    onChangeText?.(text)
  }

  const handleSearch = () => {
    onSearch?.(searchValue)
  }

  return (
    <Input
      accessory={
        <TouchableOpacity
          accessibilityLabel={labels.search}
          accessibilityRole="button"
          activeOpacity={opacity.pressed}
          hitSlop={spacing['2']}
          onPress={handleSearch}
        >
          <Icon color={theme.colors.icon.secondary} name="search" />
        </TouchableOpacity>
      }
      onChangeText={handleChangeText}
      // The text of the field itself: keys typed just before may not have reached `value` yet.
      onSubmitEditing={
        ({ nativeEvent }) => {
          onSearch?.(nativeEvent.text)
        }
      }
      placeholder={placeholder}
      value={searchValue}
      {...props}
    />
  )
}
