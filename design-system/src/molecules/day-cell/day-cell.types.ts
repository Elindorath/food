/**
 * DayCell component types
 */

export type DayCellProps = {

  /** Full date (« vendredi 13 novembre »). */
  accessibilityLabel: string;
  day: number | string;

  /** Short weekday (« ven. »). */
  weekday: string;
  onPress?: () => void;
  selected?: boolean;
  testID?: string;
}
