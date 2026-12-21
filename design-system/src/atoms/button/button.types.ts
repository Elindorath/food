/**
 * Button component types
 */

import type { ReactNode } from 'react'
import type { PressableProps } from 'react-native'

type ButtonProps = Omit<PressableProps, 'onPress' | 'style'> & {
  children: ReactNode;
  disabled?: boolean;
  fullWidth?: boolean;
  loading?: boolean;
  onPress?: () => void;
  size?: ButtonSize;
  testID?: string;
  variant?: ButtonVariant;
}

type ButtonSize = 'large' | 'medium' | 'small'

type ButtonVariant = 'destructive' | 'ghost' | 'primary' | 'secondary'

export type { ButtonProps, ButtonSize, ButtonVariant }
