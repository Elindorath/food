/**
 * SearchBar component - Input + Icon (recherche)
 */

import { useState } from 'react'
import { TouchableOpacity } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Input } from '../../atoms/input/input'
import { opacity } from '../../tokens/opacity/opacity'
import { spacing } from '../../tokens/spacing/spacing'

import type { SearchBarProps } from './search-bar.types'

export const SearchBar = ({
  onChangeText,
  onSearch,
  placeholder,
  value = '',
  ...props
}: SearchBarProps) => {
  const { theme } = useUnistyles()
  const [searchValue, setSearchValue] = useState(value)

  const handleChangeText = (text: string) => {
    setSearchValue(text)
    onChangeText?.(text)
  }

  const handleSearch = () => {
    onSearch?.(searchValue)
  }

  return (
    <Input
      accessory={
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={opacity.pressed}
          hitSlop={spacing['2']}
          onPress={handleSearch}
        >
          <Icon color={theme.colors.icon.secondary} name="search" />
        </TouchableOpacity>
      }
      onChangeText={handleChangeText}
      placeholder={placeholder}
      value={searchValue}
      {...props}
    />
  )
}
