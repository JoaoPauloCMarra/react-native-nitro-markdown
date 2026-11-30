import { createContext, useContext } from "react";
import {
  useWindowDimensions,
  type ColorValue,
  type TextProps,
} from "react-native";

/** Font extents above and below the baseline, as positive numbers. */
export type FontMetrics = { ascender: number; descender: number };

/**
 * The text around an inline formula: the formula takes its size and color
 * from it and scales down to fit its width.
 */
export type InlineMathText = {
  fontSize?: number;
  /** The fixed line height, or undefined when the lines take their height from their content. */
  lineHeight?: number;
  /** The line height set in the style, kept after a tall formula drops it. */
  styleLineHeight?: number;
  color?: ColorValue;
  /**
   * How much the OS text size enlarges this text. Font size and line height
   * above are style values; the text draws them this many times larger.
   */
  fontScale: number;
  maxWidth?: number;
  /** iOS only: the text font, read from the first laid-out line. */
  fontMetrics?: FontMetrics;
  /**
   * Called by a formula taller than the line. The text then drops its fixed
   * line height: with it, Android squeezes the formula and clips the words on
   * its line, and iOS draws it over the line above.
   */
  setTall: (id: string, tall: boolean) => void;
};

// Kept apart from the text component so the `/math` subpath does not bundle it.
export const InlineMathTextContext = createContext<InlineMathText | null>(null);

/** The surrounding Markdown text, or null outside a Markdown text run. */
export const useInlineMathText = () => useContext(InlineMathTextContext);

/**
 * The OS text size multiplier that a Text applies to its font size and line
 * height, with the Text's `allowFontScaling` and `maxFontSizeMultiplier`.
 */
export const useTextFontScale = ({
  allowFontScaling = true,
  maxFontSizeMultiplier,
}: Pick<TextProps, "allowFontScaling" | "maxFontSizeMultiplier"> = {}) => {
  const { fontScale } = useWindowDimensions();
  if (!allowFontScaling || !(fontScale > 0)) return 1;
  return maxFontSizeMultiplier != null && maxFontSizeMultiplier >= 1
    ? Math.min(fontScale, maxFontSizeMultiplier)
    : fontScale;
};
