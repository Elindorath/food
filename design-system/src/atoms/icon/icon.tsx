/**
 * Icon component
 */

// Each icon from its own module: the package's index re-exports every icon, which Babel takes several seconds to compile.
import ArrowLeft from 'lucide-react-native/icons/arrow-left'
import Calendar from 'lucide-react-native/icons/calendar'
import Check from 'lucide-react-native/icons/check'
import ChefHat from 'lucide-react-native/icons/chef-hat'
import ChevronDown from 'lucide-react-native/icons/chevron-down'
import ChevronLeft from 'lucide-react-native/icons/chevron-left'
import ChevronRight from 'lucide-react-native/icons/chevron-right'
import ChevronUp from 'lucide-react-native/icons/chevron-up'
import CircleCheck from 'lucide-react-native/icons/circle-check'
import CircleAlert from 'lucide-react-native/icons/circle-exclamation-point'
import CirclePlus from 'lucide-react-native/icons/circle-plus'
import CircleX from 'lucide-react-native/icons/circle-x'
import Ellipsis from 'lucide-react-native/icons/ellipsis'
import Flame from 'lucide-react-native/icons/flame'
import GripVertical from 'lucide-react-native/icons/grip-vertical'
import Heart from 'lucide-react-native/icons/heart'
import Home from 'lucide-react-native/icons/house'
import ImageIcon from 'lucide-react-native/icons/image'
import ImageOff from 'lucide-react-native/icons/image-off'
import Info from 'lucide-react-native/icons/info'
import Leaf from 'lucide-react-native/icons/leaf'
import Lightbulb from 'lucide-react-native/icons/lightbulb'
import Minus from 'lucide-react-native/icons/minus'
import Package from 'lucide-react-native/icons/package'
import Pencil from 'lucide-react-native/icons/pencil'
import Plus from 'lucide-react-native/icons/plus'
import Save from 'lucide-react-native/icons/save'
import Search from 'lucide-react-native/icons/search'
import Settings from 'lucide-react-native/icons/settings'
import Share from 'lucide-react-native/icons/share'
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket'
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal'
import Sprout from 'lucide-react-native/icons/sprout'
import Star from 'lucide-react-native/icons/star'
import Timer from 'lucide-react-native/icons/timer'
import Trash2 from 'lucide-react-native/icons/trash'
import User from 'lucide-react-native/icons/user'
import Users from 'lucide-react-native/icons/users'
import X from 'lucide-react-native/icons/x'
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
