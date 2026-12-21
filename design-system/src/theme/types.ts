type BackgroundColor = keyof Theme['colors']['background']
type BorderColor = keyof Theme['colors']['border']
type IconColor = keyof Theme['colors']['icon']
type OverlayColor = keyof Theme['colors']['overlay']
type TextColor = keyof Theme['colors']['text']

type Theme = {
  colors: {
    background: {
      /** "Favorites" or inspirational sections */
      accent: string;
      accentStrong: string;
      accentWeak: string;

      /** Main screen background */
      default: string;
      defaultStrong: string;

      /** Destructive buttons */
      destructive: string;

      /** Destructive buttons, hovered or pressed */
      destructiveStrong: string;
      error: string;
      errorStrong: string;
      errorWeak: string;
      info: string;
      infoStrong: string;
      infoWeak: string;

      /** "Health" or success sections */
      primary: string;
      primaryStrong: string;
      primaryWeak: string;

      /** Discrete banners */
      success: string;
      successStrong: string;
      successWeak: string;

      /** Cards, menus, search bars */
      surface: string;
      warning: string;
      warningStrong: string;
      warningWeak: string;
    };
    border: {
      /** Focus on action buttons */
      action: string;

      /** Focus, selection */
      active: string;

      /** Input borders, secondary buttons */
      default: string;

      /** Outline of raised surfaces, where their shadow does not show */
      elevation: string;
      error: string;

      /** Separators, card borders */
      subtle: string;
      success: string;
    };
    icon: {
      /** Active state icons */
      active: string;

      /** Standard icons (trash, settings) */
      default: string;
      error: string;

      /** Favorite icon */
      heart: string;
      info: string;

      /** Icons on `background.accent` */
      onAccent: string;

      /** Icons on `background.primary` */
      onDefault: string;

      /** Chevrons, inactive tabs */
      secondary: string;
      success: string;

      /** Decorative icons only */
      tertiary: string;
      warning: string;
    };
    overlay: {
      /** Frost effect, tinted with `background.default` */
      frost: string;

      /** Gradient behind text laid over a photo */
      image: string;

      /** Modal background */
      scrim: string;
    };
    text: {
      /** Error text */
      error: string;

      /** Info text */
      info: string;
      link: string;

      /** Text on `background.accent` (call to action) */
      onAccent: string;

      /** Text on `background.primary` */
      onDefault: string;
      onDestructive: string;

      /** Titles and body text */
      primary: string;

      /** Subtitles, metadata (reading time, dates) */
      secondary: string;

      /** Success text */
      success: string;

      /** Placeholders, legal mentions */
      tertiary: string;

      /** Warning text */
      warning: string;
    };
  };
}

export type { BackgroundColor, BorderColor, IconColor, OverlayColor, TextColor, Theme }
