import type { FC, ReactNode } from "react";
import { StyleSheet, Platform, type TextStyle } from "react-native";
import { MarkdownText } from "./markdown-text";
import { createThemedStyles } from "./style-cache";
import { useMarkdownContext } from "../MarkdownContext";
import type { MarkdownTheme } from "../theme";

type HeadingProps = {
  level: number;
  children: ReactNode;
  style?: TextStyle;
  /**
   * The spoken text of a heading that holds inline math. Set it so formulas
   * follow the heading size; on iOS it is the heading's accessibility label.
   */
  mathLabel?: string;
};

const ANDROID_SYSTEM_FONTS = new Set([
  "sans-serif",
  "sans-serif-medium",
  "sans-serif-light",
  "sans-serif-condensed",
  "sans-serif-thin",
  "serif",
  "monospace",
]);

export const Heading: FC<HeadingProps> = ({
  level,
  children,
  style,
  mathLabel,
}) => {
  const { theme } = useMarkdownContext();
  const styles = getHeadingStyles(theme);

  const headingStyles = [
    styles.heading,
    level === 1 && styles.h1,
    level === 2 && styles.h2,
    level === 3 && styles.h3,
    level === 4 && styles.h4,
    level === 5 && styles.h5,
    level === 6 && styles.h6,
  ];

  return (
    <MarkdownText
      style={[...headingStyles, style]}
      accessibilityRole="header"
      mathLabel={mathLabel}
    >
      {children}
    </MarkdownText>
  );
};

const getHeadingWeight = (theme: MarkdownTheme) =>
  theme.headingWeight ??
  (Platform.OS === "android" &&
  theme.fontFamilies.heading &&
  !ANDROID_SYSTEM_FONTS.has(theme.fontFamilies.heading)
    ? "normal"
    : "700");

const createStyles = (theme: MarkdownTheme) =>
  StyleSheet.create({
    heading: {
      color: theme.colors.heading,
      fontWeight: getHeadingWeight(theme),
      marginTop: theme.spacing.xl,
      marginBottom: theme.spacing.m,
      fontFamily: theme.fontFamilies.heading,
      letterSpacing: -0.2,
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
    h1: {
      fontSize: theme.fontSizes.h1,
      lineHeight: theme.fontSizes.h1 * 1.3,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
      paddingBottom: theme.spacing.s,
      letterSpacing: -0.6,
    },
    h2: {
      fontSize: theme.fontSizes.h2,
      lineHeight: theme.fontSizes.h2 * 1.3,
      letterSpacing: -0.4,
    },
    h3: {
      fontSize: theme.fontSizes.h3,
      lineHeight: theme.fontSizes.h3 * 1.3,
      letterSpacing: -0.2,
    },
    h4: {
      fontSize: theme.fontSizes.h4,
      lineHeight: theme.fontSizes.h4 * 1.3,
    },
    h5: {
      fontSize: theme.fontSizes.h5,
      lineHeight: theme.fontSizes.h5 * 1.3,
    },
    h6: {
      fontSize: theme.fontSizes.h6,
      lineHeight: theme.fontSizes.h6 * 1.3,
      color: theme.colors.textMuted,
    },
  });

const getHeadingStyles = createThemedStyles(createStyles);
