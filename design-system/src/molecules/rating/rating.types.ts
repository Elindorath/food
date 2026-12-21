/**
 * Rating component types
 */

type RatingGlyph = 'chefHat' | 'star'

type RatingProps = {

  /** 0 to 5; rounded to the nearest glyph. */
  value: number;
  accessibilityLabel?: string;
  glyph?: RatingGlyph;

  /** Exact value shown next to the glyphs (« 4,5 », « 2/5 »); not shown in large. */
  label?: string;

  /** Required in large. */
  onChange?: (value: number) => void;

  /** Sizes `small` and `medium` display a value; `large` is the input. */
  size?: RatingSize;
  testID?: string;
}

type RatingSize = 'large' | 'medium' | 'small'

export type { RatingGlyph, RatingProps, RatingSize }
