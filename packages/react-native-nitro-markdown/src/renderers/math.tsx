import type { FC, ComponentType, ReactNode } from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  PanResponder,
  StyleSheet,
  Platform,
  type ColorValue,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import {
  useInlineMathText,
  useTextFontScale,
  type InlineMathText,
} from "./inline-math-context";
import { createThemedStyles } from "./style-cache";
import { useMarkdownContext } from "../MarkdownContext";
import { getMonoFontFamily, type MarkdownTheme } from "../theme";

export { normalizeInlineMathContent } from "../utils/math-content";

export type LatexViewProps = {
  latex: string;
  fontSize?: number;
  displayMode?: boolean;
  color?: string;
  style?: StyleProp<ViewStyle>;
  onError?: (event: { nativeEvent: { error: string } }) => void;
};

export type LatexViewComponent = ComponentType<LatexViewProps>;

/** Natural ink size of a formula; the baseline sits `depth` above its bottom. */
export type LatexMetrics = { width: number; height: number; depth: number };

export type LatexMetricsReader = (
  latex: string,
  fontSize: number,
  displayMode: boolean,
  color?: ColorValue,
) => LatexMetrics | null;

type MathInlineProps = {
  content?: string;
  style?: ViewStyle;
  LatexView?: LatexViewComponent;
  getLatexMetrics?: LatexMetricsReader;
};

const INLINE_DISPLAY_MATH_PATTERN =
  /\\(?:frac|dfrac|tfrac|sqrt|sum|prod|int|lim|begin|matrix|pmatrix|bmatrix|cases)\b/;

type MathRenderBoundaryProps = {
  content: string;
  children: (hasRenderError: boolean, onError: () => void) => ReactNode;
};

const MathRenderBoundary: FC<MathRenderBoundaryProps> = ({
  content,
  children,
}) => {
  const contentToken = useMemo(() => Symbol(content.length), [content]);
  const [failedToken, setFailedToken] = useState<symbol | null>(null);

  const onError = useCallback(() => {
    setFailedToken(contentToken);
  }, [contentToken]);

  return children(failedToken === contentToken, onError);
};

// Sized for body text; inside other text (a heading, a table cell) it scales
// with that text's font size.
function getInlineMathFontSize(
  content: string,
  theme: MarkdownTheme,
  textFontSize?: number,
) {
  const bodySize = INLINE_DISPLAY_MATH_PATTERN.test(content)
    ? theme.fontSizes.xl + 2
    : theme.fontSizes.l;
  if (textFontSize === undefined || theme.fontSizes.m <= 0) return bodySize;
  return (bodySize * textFontSize) / theme.fontSizes.m;
}

// Font extents as parts of the font size, where the font is not known.
const DESCENT_RATIO = 0.2;
const NATURAL_LINE_RATIO = 1.2;
// iOS puts the bottom of an inline view below the baseline by the descender
// of the text font, less the descender of the 12 pt system font that the
// attachment glyph uses (measured: 0.8 pt at 16 pt, 4.3 pt at 32 pt).
const IOS_ATTACHMENT_DESCENT = 2.7;
const INLINE_MATH_MARGIN = 1;

// The line height, the room below the baseline, and how far below the
// baseline the host puts the bottom of an inline view (`sink`). Android puts
// it on the baseline and centers the glyphs in a fixed line height, which adds
// half the extra height below them. iOS sinks it (see IOS_ATTACHMENT_DESCENT).
// The iOS line descender already holds the extra height; its ascender also
// counts the formulas on the line, so it is not used.
function getLineRoom(text: InlineMathText, textFontSize: number) {
  const descender = text.fontMetrics?.descender;
  if (descender !== undefined) {
    const room = Math.abs(descender);
    return { room, sink: Math.max(0, room - IOS_ATTACHMENT_DESCENT) };
  }
  return { room: getEstimatedRoom(text.lineHeight, textFontSize), sink: 0 };
}

function getEstimatedRoom(lineHeight: number | undefined, textFontSize: number) {
  const naturalLine = textFontSize * NATURAL_LINE_RATIO;
  const extra = Math.max(0, ((lineHeight ?? naturalLine) - naturalLine) / 2);
  return textFontSize * DESCENT_RATIO + extra;
}

// Inside Text a view sits with its bottom on the text baseline. The formula
// moves down by its depth to put its own baseline there, but only as far as
// the line has room below the baseline: neither platform grows a line
// downward for an inline view, so ink below that room is clipped or drawn over
// the next line. A formula wider than the text draws at a smaller font size;
// its size scales with the font size. A formula that does not fit the line
// height set in the style, above or below the baseline, is `tall`: its text
// then drops that line height and lets the lines grow. The test uses the style
// value, which dropping it does not change, so the result cannot flip back.
function getInlineMathLayout(
  metrics: LatexMetrics | null,
  fontSize: number,
  textFontSize: number,
  text: InlineMathText,
) {
  if (!metrics || metrics.width <= 0 || metrics.height <= 0) {
    return { shift: 0, fontSize, tall: false };
  }
  // The formula's side margins take part of the text width.
  const maxWidth =
    text.maxWidth === undefined ? undefined : text.maxWidth - 2 * INLINE_MATH_MARGIN;
  const scale =
    maxWidth !== undefined && maxWidth > 0 && metrics.width > maxWidth
      ? maxWidth / metrics.width
      : 1;
  const { room, sink } = getLineRoom(text, textFontSize);
  const depth = metrics.depth * scale;
  const ascent = metrics.height * scale - depth;
  const styleLineHeight = text.styleLineHeight;
  const styleRoom = getEstimatedRoom(styleLineHeight, textFontSize);
  return {
    shift: Math.min(depth, room) - sink,
    fontSize: fontSize * scale,
    tall:
      styleLineHeight !== undefined &&
      (ascent > styleLineHeight - styleRoom || depth > styleRoom),
  };
}

type HorizontalMathViewportProps = {
  children: ReactNode;
  contentWidth?: number;
  style: StyleProp<ViewStyle>;
  contentStyle: StyleProp<ViewStyle>;
};

const HorizontalMathViewport: FC<HorizontalMathViewportProps> = ({
  children,
  contentWidth,
  style,
  contentStyle,
}) => {
  const [viewportWidth, setViewportWidth] = useState(0);
  const [measuredContentWidth, setMeasuredContentWidth] = useState(
    contentWidth ?? 0,
  );
  const [offset, setOffset] = useState(0);
  const viewportWidthRef = useRef(0);
  const contentWidthRef = useRef(contentWidth ?? 0);
  const offsetRef = useRef(0);
  const gestureStartOffsetRef = useRef(0);
  const [panHandlers, setPanHandlers] = useState<
    ReturnType<typeof PanResponder.create>["panHandlers"] | null
  >(null);

  const setClampedOffset = useCallback((nextOffset: number) => {
    const maxOffset = Math.max(
      0,
      contentWidthRef.current - viewportWidthRef.current,
    );
    const clampedOffset = Math.min(0, Math.max(-maxOffset, nextOffset));
    offsetRef.current = clampedOffset;
    setOffset(clampedOffset);
  }, []);

  useEffect(() => {
    if (typeof contentWidth !== "number") return;

    contentWidthRef.current = contentWidth;
    setMeasuredContentWidth(contentWidth);
    setClampedOffset(offsetRef.current);
  }, [contentWidth, setClampedOffset]);

  const handleViewportLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewportWidthRef.current = event.nativeEvent.layout.width;
      setViewportWidth(viewportWidthRef.current);
      setClampedOffset(offsetRef.current);
    },
    [setClampedOffset],
  );

  const handleContentLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (typeof contentWidth === "number") return;

      contentWidthRef.current = event.nativeEvent.layout.width;
      setMeasuredContentWidth(contentWidthRef.current);
      setClampedOffset(offsetRef.current);
    },
    [contentWidth, setClampedOffset],
  );

  useEffect(() => {
    const responder = PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gestureState) => {
        const hasOverflow =
          contentWidthRef.current > viewportWidthRef.current + 1;
        const isHorizontal =
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) + 4;
        return hasOverflow && isHorizontal;
      },
      onPanResponderGrant: () => {
        gestureStartOffsetRef.current = offsetRef.current;
      },
      onPanResponderMove: (_event, gestureState) => {
        setClampedOffset(gestureStartOffsetRef.current + gestureState.dx);
      },
      onPanResponderTerminationRequest: () => false,
    });

    setPanHandlers(responder.panHandlers);
  }, [setClampedOffset]);

  const centeredOffset =
    measuredContentWidth > 0 && viewportWidth > measuredContentWidth
      ? (viewportWidth - measuredContentWidth) / 2
      : 0;

  return (
    <View
      style={style}
      onLayout={handleViewportLayout}
      pointerEvents="box-only"
      {...(panHandlers ?? {})}
    >
      <View
        style={[
          contentStyle,
          typeof contentWidth === "number" && { width: contentWidth },
          { transform: [{ translateX: centeredOffset + offset }] },
        ]}
        onLayout={handleContentLayout}
        pointerEvents="none"
      >
        {children}
      </View>
    </View>
  );
};

const createMathStyles = (theme: MarkdownTheme) =>
  StyleSheet.create({
    mathInlineContainer: {
      marginHorizontal: 2,
      justifyContent: "center",
    },
    mathInlineFallbackContainer: {
      backgroundColor: theme.colors.codeBackground,
      paddingHorizontal: theme.spacing.xs,
      paddingVertical: 2,
      borderRadius: theme.borderRadius.s,
      marginHorizontal: 2,
    },
    mathInlineFallback: {
      fontFamily: getMonoFontFamily(theme),
      fontSize: theme.fontSizes.s,
      color: theme.colors.code,
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
    ratexInline: {
      backgroundColor: "transparent",
      flexShrink: 0,
    },
    mathInlineInText: {
      marginHorizontal: INLINE_MATH_MARGIN,
    },
    mathInlineFallbackInText: {
      fontFamily: getMonoFontFamily(theme),
      color: theme.colors.code,
      backgroundColor: theme.colors.codeBackground,
    },
    mathBlockContainer: {
      width: "100%",
      maxWidth: "100%",
      alignSelf: "stretch",
      marginVertical: theme.spacing.m,
    },
    mathBlockScroll: {
      width: "100%",
      alignSelf: "stretch",
      maxWidth: "100%",
      overflow: "hidden",
    },
    mathBlockScrollContent: {
      alignSelf: "flex-start",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.s,
    },
    ratexBlock: {
      backgroundColor: "transparent",
      flexShrink: 0,
    },
    mathBlockFallbackContainer: {
      width: "100%",
      maxWidth: "100%",
      alignSelf: "stretch",
      marginVertical: theme.spacing.m,
      paddingVertical: theme.spacing.m,
      paddingHorizontal: theme.spacing.l,
      backgroundColor: theme.colors.codeBackground,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: "hidden",
    },
    mathBlockFallback: {
      fontFamily: getMonoFontFamily(theme),
      fontSize: theme.fontSizes.m,
      color: theme.colors.code,
      textAlign: "center",
      flexShrink: 0,
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
  });

const getMathStyles = createThemedStyles(createMathStyles);

export const MathInline: FC<MathInlineProps> = ({
  content,
  style,
  LatexView: RaTeXView,
  getLatexMetrics,
}) => {
  const { theme } = useMarkdownContext();
  const styles = getMathStyles(theme);
  const text = useInlineMathText();
  const fontScale = useTextFontScale();

  if (!content) return null;

  if (text) {
    return (
      <MathInlineInText
        content={content}
        text={text}
        {...(style ? { style } : {})}
        {...(RaTeXView ? { LatexView: RaTeXView } : {})}
        {...(getLatexMetrics ? { getLatexMetrics } : {})}
      />
    );
  }

  return (
    <MathRenderBoundary content={content}>
      {(hasRenderError, onError) =>
        RaTeXView && !hasRenderError ? (
          <View
            style={[styles.mathInlineContainer, style]}
            accessible
            accessibilityLabel={content}
          >
            <RaTeXView
              latex={content}
              fontSize={getInlineMathFontSize(content, theme) * fontScale}
              displayMode={false}
              style={styles.ratexInline}
              {...(theme.colors.text ? { color: theme.colors.text } : {})}
              onError={onError}
            />
          </View>
        ) : (
          <View style={[styles.mathInlineFallbackContainer, style]}>
            <Text style={styles.mathInlineFallback}>{content}</Text>
          </View>
        )
      }
    </MathRenderBoundary>
  );
};

type MathInlineInTextProps = Omit<MathInlineProps, "content"> & {
  content: string;
  text: InlineMathText;
};

const MathInlineInText: FC<MathInlineInTextProps> = ({
  content,
  style,
  text,
  LatexView: RaTeXView,
  getLatexMetrics,
}) => {
  const { theme } = useMarkdownContext();
  const styles = getMathStyles(theme);
  // The formula draws at the size the text draws at, OS text size included.
  const { fontScale } = text;
  const fontSize = getInlineMathFontSize(content, theme, text.fontSize) * fontScale;
  const color = text.color ?? theme.colors.text;
  const metrics = useMemo(
    () => getLatexMetrics?.(content, fontSize, false, color) ?? null,
    [getLatexMetrics, content, fontSize, color],
  );
  const layout = getInlineMathLayout(
    metrics,
    fontSize,
    (text.fontSize ?? theme.fontSizes.m) * fontScale,
    {
      ...text,
      ...(text.lineHeight === undefined ? {} : { lineHeight: text.lineHeight * fontScale }),
      ...(text.styleLineHeight === undefined
        ? {}
        : { styleLineHeight: text.styleLineHeight * fontScale }),
    },
  );
  const shift = layout.shift;
  const id = useId();
  const { setTall } = text;
  const { tall } = layout;
  useEffect(() => {
    setTall(id, tall);
    return () => setTall(id, false);
  }, [setTall, id, tall]);
  // No metrics means the formula does not parse. iOS RaTeX then draws nothing
  // and reports no error, so the fallback is chosen here.
  const parses = !getLatexMetrics || metrics !== null;

  return (
    <MathRenderBoundary content={content}>
      {(hasRenderError, onError) =>
        RaTeXView && parses && !hasRenderError ? (
          <View
            style={[
              styles.mathInlineInText,
              shift !== 0 && { transform: [{ translateY: shift }] },
              style,
            ]}
            accessible
            accessibilityLabel={content}
          >
            <RaTeXView
              latex={content}
              fontSize={layout.fontSize}
              displayMode={false}
              style={styles.ratexInline}
              {...(color ? { color: color as string } : {})}
              onError={onError}
            />
          </View>
        ) : (
          <Text style={styles.mathInlineFallbackInText}>{content}</Text>
        )
      }
    </MathRenderBoundary>
  );
};

type MathBlockProps = {
  content?: string;
  style?: ViewStyle;
  LatexView?: LatexViewComponent;
};

export const MathBlock: FC<MathBlockProps> = ({
  content,
  style,
  LatexView: RaTeXView,
}) => {
  const { theme } = useMarkdownContext();
  const styles = getMathStyles(theme);
  const fontScale = useTextFontScale();

  if (!content) return null;

  return (
    <MathRenderBoundary content={content}>
      {(hasRenderError, onError) =>
        RaTeXView && !hasRenderError ? (
          <View
            style={[styles.mathBlockContainer, style]}
            accessible
            accessibilityLabel={content}
          >
            <HorizontalMathViewport
              style={styles.mathBlockScroll}
              contentStyle={styles.mathBlockScrollContent}
            >
              <RaTeXView
                latex={content}
                fontSize={theme.fontSizes.xl * fontScale}
                displayMode
                style={styles.ratexBlock}
                {...(theme.colors.text ? { color: theme.colors.text } : {})}
                onError={onError}
              />
            </HorizontalMathViewport>
          </View>
        ) : (
          <View style={[styles.mathBlockFallbackContainer, style]}>
            <HorizontalMathViewport
              style={styles.mathBlockScroll}
              contentStyle={styles.mathBlockScrollContent}
            >
              <Text style={styles.mathBlockFallback}>{content}</Text>
            </HorizontalMathViewport>
          </View>
        )
      }
    </MathRenderBoundary>
  );
};
