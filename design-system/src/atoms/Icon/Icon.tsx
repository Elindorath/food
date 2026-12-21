/**
 * Icon component
 */

import { ArrowLeft, Calendar, Check, ChefHat, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleAlert, CircleCheck, CirclePlus, CircleX, Ellipsis, Flame, GripVertical, Heart, Home, ImageIcon, ImageOff, Info, Leaf, Lightbulb, Minus, Package, Pencil, Plus, Save, Search, Settings, Share, ShoppingBasket, SlidersHorizontal, Sprout, Star, Timer, Trash2, User, Users, X } from 'lucide-react-native'
import { useUnistyles } from 'react-native-unistyles'

import type { IconName } from '../../tokens/icons/icons'

import type { LucideIcon } from 'lucide-react-native'

import type { IconProps, IconSize } from './icon.types'

const icons: { [key in IconName]: LucideIcon } = {
  arrowLeft: ArrowLeft,
  calendar: Calendar,
  check: Check,
  chefHat: ChefHat,
  chevronDown: ChevronDown,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  chevronUp: ChevronUp,
  circleAlert: CircleAlert,
  circleCheck: CircleCheck,
  circlePlus: CirclePlus,
  circleX: CircleX,
  ellipsis: Ellipsis,
  flame: Flame,
  gripVertical: GripVertical,
  heart: Heart,
  home: Home,
  image: ImageIcon,
  imageOff: ImageOff,
  info: Info,
  leaf: Leaf,
  lightbulb: Lightbulb,
  minus: Minus,
  package: Package,
  pencil: Pencil,
  plus: Plus,
  save: Save,
  search: Search,
  settings: Settings,
  share: Share,
  shoppingBasket: ShoppingBasket,
  slidersHorizontal: SlidersHorizontal,
  sprout: Sprout,
  star: Star,
  timer: Timer,
  trash2: Trash2,
  user: User,
  users: Users,
  x: X,
}

const sizeMap: { [key in IconSize]: number } = {
  large: 32,
  medium: 24,
  small: 16,
  xlarge: 48,
}

export const Icon = ({
  name,
  testID,
  color,
  filled = false,
  size = 'medium',
}: IconProps) => {
  const { theme } = useUnistyles()
  const iconSize = sizeMap[size]
  const iconColor = color ?? theme.colors.icon.default

  const IconComponent = icons[name]

  return (
    <IconComponent
      color={iconColor}
      fill={filled ? iconColor : 'none'}
      size={iconSize}
      testID={testID}
    />
  )
}
