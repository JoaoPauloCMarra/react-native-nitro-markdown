import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type { ComponentRef, FC, ReactNode, RefObject } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextLayoutEvent,
  type TextProps,
  type TextStyle,
} from "react-native";
import {
  InlineMathTextContext,
  useTextFontScale,
  type FontMetrics,
  type InlineMathText,
} from "./inline-math-context";

/** The first line of a list item's text, in the item's content box. */
export type FirstLine = { baseline: number; capHeight: number };

/**
 * Set by a list item: a formula can make the first line of its text taller,
 * and the marker moves down to stay on the text baseline.
 */
export type ListMarkerAnchor = {
  content: RefObject<ComponentRef<typeof View> | null>;
  /** The first line of the text `owner`, or undefined once it is not at the top. */
  report: (owner: string, line: FirstLine | undefined) => void;
};

export const ListMarkerAnchorContext = createContext<ListMarkerAnchor | null>(null);

type MarkdownTextProps = Omit<TextProps, "style" | "children"> & {
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
  /**
   * The spoken text of a text that holds formulas, undefined without
   * formulas. iOS reads a view inside text as an object placeholder, so on
   * iOS this is the text's accessibility label.
   */
  mathLabel: string | undefined;
  /**
   * False where the text takes the width of its content (a table cell): its
   * width is then no limit for the formulas in it.
   */
  fitMathToWidth?: boolean;
};

/** A Text that tells the inline formulas in it how to fit the text. */
export const MarkdownText: FC<MarkdownTextProps> = ({
  mathLabel,
  fitMathToWidth = true,
  ...rest
}) => {
  if (mathLabel === undefined) return <Text {...rest} />;
  const props = Platform.OS === "ios" ? { accessibilityLabel: mathLabel, ...rest } : rest;
  return fitMathToWidth ? <FittedMathText {...props} /> : <MathText {...props} />;
};

type MathTextProps = Omit<MarkdownTextProps, "mathLabel" | "fitMathToWidth">;

type TallFormulas = ReadonlySet<string>;
type TallFormulaEvent = { id: string; tall: boolean };

const updateTallFormulas = (
  current: TallFormulas,
  { id, tall }: TallFormulaEvent,
): TallFormulas => {
  if (current.has(id) === tall) return current;
  const next = new Set(current);
  if (tall) next.add(id);
  else next.delete(id);
  return next;
};

const NO_TALL_FORMULAS: TallFormulas = new Set();

// The key must go: a `lineHeight: undefined` entry keeps the native value.
const withoutLineHeight = (style: TextStyle | undefined): TextStyle => {
  const { lineHeight: _lineHeight, ...rest } = style ?? {};
  return rest;
};

const MathText: FC<MathTextProps & { maxWidth?: number }> = ({
  style,
  maxWidth,
  ...props
}) => {
  const [tallFormulas, dispatch] = useReducer(updateTallFormulas, NO_TALL_FORMULAS);
  const setTall = useCallback(
    (id: string, tall: boolean) => dispatch({ id, tall }),
    [],
  );
  const [fontMetrics, setFontMetrics] = useState<FontMetrics>();
  const hasTallFormula = tallFormulas.size > 0;
  const flat = useMemo(
    () => StyleSheet.flatten(style) as TextStyle | undefined,
    [style],
  );
  const fontSize = flat?.fontSize;
  const styleLineHeight = flat?.lineHeight;
  const lineHeight = hasTallFormula ? undefined : styleLineHeight;
  const color = flat?.color;
  const fontScale = useTextFontScale(props);
  const value = useMemo<InlineMathText>(
    () => ({
      setTall,
      fontScale,
      ...(fontSize === undefined ? {} : { fontSize }),
      ...(lineHeight === undefined ? {} : { lineHeight }),
      ...(styleLineHeight === undefined ? {} : { styleLineHeight }),
      ...(color === undefined ? {} : { color }),
      ...(maxWidth === undefined ? {} : { maxWidth }),
      ...(fontMetrics === undefined ? {} : { fontMetrics }),
    }),
    [setTall, fontScale, fontSize, lineHeight, styleLineHeight, color, maxWidth, fontMetrics],
  );
  const anchor = useContext(ListMarkerAnchorContext);
  const textRef = useRef<ComponentRef<typeof View>>(null);
  const owner = useId();
  // measureLayout answers later; an answer after unmount must not report.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      anchor?.report(owner, undefined);
    };
  }, [anchor, owner]);
  const { onTextLayout } = props;
  const handleTextLayout = (event: TextLayoutEvent) => {
    const line = event.nativeEvent.lines[0];
    if (line && Platform.OS === "ios") {
      setFontMetrics((current) =>
        current?.ascender === line.ascender && current.descender === line.descender
          ? current
          : { ascender: line.ascender, descender: line.descender },
      );
    }
    const content = anchor?.content.current;
    if (line && anchor && content && textRef.current) {
      textRef.current.measureLayout(content, (_x, y) => {
        if (!mounted.current) return;
        // Only the text at the top of the item sits next to the marker.
        anchor.report(
          owner,
          y < 1
            ? { baseline: line.y + line.ascender, capHeight: line.capHeight }
            : undefined,
        );
      });
    }
    onTextLayout?.(event);
  };

  return (
    <InlineMathTextContext.Provider value={value}>
      <Text
        {...props}
        ref={textRef}
        {...(Platform.OS === "ios" || anchor ? { onTextLayout: handleTextLayout } : {})}
        style={hasTallFormula ? withoutLineHeight(flat) : style}
      />
    </InlineMathTextContext.Provider>
  );
};

// The widest layout seen for the current window width. A smaller width is
// ignored: a Text that takes the width of its content gets narrower when its
// formulas scale down, and must not scale them again.
type MeasuredWidth = { windowWidth: number; width: number };

const FittedMathText: FC<MathTextProps> = ({ onLayout, ...props }) => {
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState<MeasuredWidth | null>(null);
  const handleLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setMeasured((current) =>
      current?.windowWidth === windowWidth && current.width >= width
        ? current
        : { windowWidth, width },
    );
    onLayout?.(event);
  };
  const maxWidth =
    measured?.windowWidth === windowWidth ? measured.width : undefined;

  return (
    <MathText
      {...props}
      {...(maxWidth === undefined ? {} : { maxWidth })}
      onLayout={handleLayout}
    />
  );
};
