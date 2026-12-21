/**
 * Card component - View + contenu structuré avec ombre
 */

import { View } from 'react-native'

import { elevation } from '../../tokens/elevation/elevation'

import { styles } from './card.styles'

import type { CardProps } from './card.types'

export const Card = ({ children, style, ...props }: CardProps) => {
  return (
    <View style={[styles.card, elevation.md, style]} {...props}>
      {children}
    </View>
  )
}
