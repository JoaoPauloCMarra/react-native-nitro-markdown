import {
  useMemo,
  useReducer,
  useRef,
  type ComponentRef,
  type FC,
  type ReactNode,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  Platform,
  type TextLayoutEvent,
  type ViewStyle,
} from "react-native";
import { useTextFontScale } from "./inline-math-context";
import {
  ListMarkerAnchorContext,
  type FirstLine,
  type ListMarkerAnchor,
} from "./markdown-text";
import { createThemedStyles } from "./style-cache";
import { useMarkdownContext } from "../MarkdownContext";
import type { MarkdownTheme } from "../theme";

type ListProps = {
  ordered: boolean;
  start?: number;
  depth: number;
  children: ReactNode;
  style?: ViewStyle;
};

// The marker line height, the same as the paragraph text.
const LINE_HEIGHT_RATIO = 1.6;
const CHECKBOX_SIZE = 18;
const CHECKBOX_MARGIN_TOP = 2;

// ordered/start stay on List for renderer API parity; markers render in ListItem.
export const List: FC<ListProps> = ({ depth, children, style }) => {
  const { theme } = useMarkdownContext();
  const styles = getListStyles(theme);
  return (
    <View style={[styles.list, depth > 0 && styles.listNested, style]}>
      {children}
    </View>
  );
};

type ListItemProps = {
  children: ReactNode;
  index: number;
  ordered: boolean;
  start: number;
  style?: ViewStyle;
};

export const ListItem: FC<ListItemProps> = ({
  children,
  index,
  ordered,
  start,
  style,
}) => {
  const { theme } = useMarkdownContext();
  const styles = getListItemStyles(theme);
  const bullet = ordered ? `${start + index}.` : "•";
  const { anchor, content, markerShift, markerTextProps } = useMarkerAnchor(theme);
  return (
    <View style={[styles.listItem, style]}>
      <Text
        {...markerTextProps}
        style={[styles.listBullet, markerShift !== 0 && { marginTop: markerShift }]}
      >
        {bullet}
      </Text>
      <View ref={content} style={styles.listItemContent}>
        <ListMarkerAnchorContext.Provider value={anchor}>
          {children}
        </ListMarkerAnchorContext.Provider>
      </View>
    </View>
  );
};

// Shifts below this are rounding, not a different first line.
const MIN_MARKER_SHIFT = 0.5;

// No text at the top of the item has reported; then the first line of the
// text there (`owner`); then also the marker's own baseline.
type MarkerAnchorState =
  | { kind: "idle" }
  | { kind: "line"; owner: string; line: FirstLine }
  | { kind: "anchored"; owner: string; line: FirstLine; markerBaseline: number };

type MarkerAnchorEvent =
  | { type: "line"; owner: string; line: FirstLine }
  | { type: "release"; owner: string }
  | { type: "marker"; baseline: number };

const IDLE: MarkerAnchorState = { kind: "idle" };

const updateMarkerAnchor = (
  state: MarkerAnchorState,
  event: MarkerAnchorEvent,
): MarkerAnchorState => {
  switch (event.type) {
    case "line": {
      if (
        state.kind !== "idle" &&
        state.owner === event.owner &&
        state.line.baseline === event.line.baseline &&
        state.line.capHeight === event.line.capHeight
      ) {
        return state;
      }
      return state.kind === "anchored"
        ? { ...state, owner: event.owner, line: event.line }
        : { kind: "line", owner: event.owner, line: event.line };
    }
    case "release":
      return state.kind !== "idle" && state.owner === event.owner ? IDLE : state;
    case "marker":
      if (state.kind === "idle") return state;
      if (state.kind === "anchored" && state.markerBaseline === event.baseline) {
        return state;
      }
      return {
        kind: "anchored",
        owner: state.owner,
        line: state.line,
        markerBaseline: event.baseline,
      };
  }
};

/**
 * How far the marker must move to stay on the baseline of the first line
 * next to it: down beside a tall formula, up when the text drops its line
 * height. The marker Text reports its own baseline once the text has
 * reported; a checkbox, which has none, uses a line of the theme line
 * height, whose baseline is about half a cap height below its middle.
 */
const useMarkerAnchor = (theme: MarkdownTheme) => {
  const content = useRef<ComponentRef<typeof View>>(null);
  const [state, dispatch] = useReducer(updateMarkerAnchor, IDLE);
  const fontScale = useTextFontScale();
  const anchor = useMemo<ListMarkerAnchor>(
    () => ({
      content,
      report: (owner, line) =>
        dispatch(line ? { type: "line", owner, line } : { type: "release", owner }),
    }),
    [],
  );
  const onMarkerTextLayout = (event: TextLayoutEvent) => {
    const line = event.nativeEvent.lines[0];
    if (line) dispatch({ type: "marker", baseline: line.y + line.ascender });
  };
  const lineHeight = theme.fontSizes.m * LINE_HEIGHT_RATIO * fontScale;
  let shift = 0;
  switch (state.kind) {
    case "idle":
      break;
    case "line":
      shift = state.line.baseline - (lineHeight + state.line.capHeight) / 2;
      break;
    case "anchored":
      shift = state.line.baseline - state.markerBaseline;
      break;
  }
  return {
    anchor,
    content,
    fontScale,
    markerShift: Math.abs(shift) >= MIN_MARKER_SHIFT ? shift : 0,
    // Only items whose text reported pay for the marker's text layout.
    markerTextProps: state.kind === "idle" ? {} : { onTextLayout: onMarkerTextLayout },
  };
};

type TaskListItemProps = {
  children: ReactNode;
  checked: boolean;
  style?: ViewStyle;
};

export const TaskListItem: FC<TaskListItemProps> = ({
  children,
  checked,
  style,
}) => {
  const { theme } = useMarkdownContext();
  const styles = getTaskListItemStyles(theme);
  const { anchor, content, markerShift, fontScale } = useMarkerAnchor(theme);
  // The box grows with the OS text size, as the text and its check mark do.
  const boxSize = CHECKBOX_SIZE * fontScale;
  const marginTop = CHECKBOX_MARGIN_TOP * fontScale + markerShift;
  return (
    <View
      style={[styles.taskListItem, style]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
    >
      <View
        style={[
          styles.taskCheckbox,
          checked && styles.taskCheckboxChecked,
          boxSize !== CHECKBOX_SIZE && { width: boxSize, height: boxSize },
          marginTop !== CHECKBOX_MARGIN_TOP && { marginTop },
        ]}
      >
        {checked ? <Text style={styles.taskCheckboxText}>✓</Text> : null}
      </View>
      <View ref={content} style={styles.taskContent}>
        <ListMarkerAnchorContext.Provider value={anchor}>
          {children}
        </ListMarkerAnchorContext.Provider>
      </View>
    </View>
  );
};

const createListStyles = (theme: MarkdownTheme) =>
  StyleSheet.create({
    list: {
      marginBottom: theme.spacing.m,
    },
    listNested: {
      marginLeft: theme.spacing.s,
      marginBottom: 0,
    },
  });

const getListStyles = createThemedStyles(createListStyles);

const createListItemStyles = (theme: MarkdownTheme) =>
  StyleSheet.create({
    listItem: {
      flexDirection: "row",
      marginBottom: theme.spacing.s,
      alignItems: "flex-start",
    },
    listBullet: {
      color: theme.colors.accent,
      fontSize: theme.fontSizes.m,
      lineHeight: theme.fontSizes.m * LINE_HEIGHT_RATIO,
      marginRight: theme.spacing.s,
      minWidth: 22,
      textAlign: "center",
      fontFamily: theme.fontFamilies.regular,
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
    listItemContent: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
    },
  });

const getListItemStyles = createThemedStyles(createListItemStyles);

const createTaskListItemStyles = (theme: MarkdownTheme) =>
  StyleSheet.create({
    taskListItem: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: theme.spacing.s,
    },
    taskCheckbox: {
      width: CHECKBOX_SIZE,
      height: CHECKBOX_SIZE,
      borderRadius: 4,
      borderWidth: 2,
      borderColor: theme.colors.accent,
      alignItems: "center",
      justifyContent: "center",
      marginRight: theme.spacing.s,
      marginTop: CHECKBOX_MARGIN_TOP,
    },
    taskCheckboxChecked: {
      backgroundColor: theme.colors.accent,
    },
    taskCheckboxText: {
      color: theme.colors.surface,
      fontSize: 12,
      lineHeight: 12,
      fontWeight: "700",
      fontFamily: theme.fontFamilies.regular,
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
    taskContent: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
    },
  });

const getTaskListItemStyles = createThemedStyles(createTaskListItemStyles);
