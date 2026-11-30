import {
  memo,
  type FC,
  Fragment,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  StyleSheet,
  Text,
  View,
  Platform,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import type { MarkdownNode } from "./headless";
import { readMathTextLabel, readTextContent } from "./utils/text-content";
import {
  useMarkdownContext,
  type CustomRenderer,
  type NodeRendererProps,
} from "./MarkdownContext";
import { Blockquote } from "./renderers/blockquote";
import { CodeBlock, InlineCode } from "./renderers/code";
import { Heading } from "./renderers/heading";
import { HorizontalRule } from "./renderers/horizontal-rule";
import { HtmlBlock, HtmlInline } from "./renderers/html";
import { Image } from "./renderers/image";
import { Link } from "./renderers/link";
import { List, ListItem, TaskListItem } from "./renderers/list";
import {
  MathInline,
  MathBlock,
  normalizeInlineMathContent,
} from "./renderers/math";
import { MarkdownText } from "./renderers/markdown-text";
import { Paragraph } from "./renderers/paragraph";
import { createThemedStyles } from "./renderers/style-cache";
import { TableRenderer } from "./renderers/table/index";
import { TableCell } from "./renderers/table/cell-content";
import { getMonoFontFamily, type MarkdownTheme } from "./theme";

const isInline = (type: MarkdownNode["type"]): boolean => {
  return (
    type === "text" ||
    type === "bold" ||
    type === "italic" ||
    type === "strikethrough" ||
    type === "link" ||
    type === "code_inline" ||
    type === "soft_break" ||
    type === "line_break" ||
    type === "html_inline" ||
    type === "math_inline"
  );
};

const TEXT_STYLE_KEYS: ReadonlySet<string> = new Set([
  "color",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  "fontVariant",
  "letterSpacing",
  "lineHeight",
  "textAlign",
  "textAlignVertical",
  "textDecorationLine",
  "textDecorationColor",
  "textDecorationStyle",
  "textShadowColor",
  "textShadowOffset",
  "textShadowRadius",
  "textTransform",
  "verticalAlign",
  "writingDirection",
  "includeFontPadding",
  "userSelect",
]);

// Splits a paragraph style into the part for its view and the part for the
// text inside it.
const splitParagraphStyle = (
  style: StyleProp<TextStyle>,
): { view: ViewStyle | undefined; text: TextStyle | undefined } => {
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  if (!flat) return { view: undefined, text: undefined };
  const view: Record<string, unknown> = {};
  const text: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    (TEXT_STYLE_KEYS.has(key) ? text : view)[key] = value;
  }
  return { view: view as ViewStyle, text: text as TextStyle };
};

const getRenderableText = (node: MarkdownNode): string => {
  if (node.content) return node.content;
  return readTextContent(node);
};

const isPlainTextInline = (node: MarkdownNode): boolean => {
  return (
    node.type === "text" ||
    node.type === "soft_break" ||
    node.type === "line_break"
  );
};

const getPlainTextInline = (
  nodes: readonly MarkdownNode[],
  start = 0,
  end = nodes.length,
): string => {
  let text = "";
  for (let index = start; index < end; index += 1) {
    const node = nodes[index]!;
    if (node.type === "line_break") {
      text += "\n";
    } else if (node.type === "soft_break") {
      text += " ";
    } else {
      text += node.content ?? "";
    }
  }
  return text;
};

type RenderChildNodesOptions = {
  children: readonly MarkdownNode[] | undefined;
  childInListItem: boolean;
  childParentIsText: boolean;
  depth: number;
  renderers: ReturnType<typeof useMarkdownContext>["renderers"];
  baseStyles: BaseStyles;
  nodeStyles: ReturnType<typeof useMarkdownContext>["styles"];
  /** Extra text style for the Text around each inline group. */
  runTextStyle?: StyleProp<TextStyle>;
};

const renderChildNodes = ({
  children,
  childInListItem,
  childParentIsText,
  depth,
  renderers,
  baseStyles,
  nodeStyles,
  runTextStyle,
}: RenderChildNodesOptions): ReactNode => {
  if (!children || children.length === 0) return null;

  const elements: ReactNode[] = [];
  let inlineGroupStart = 0;

  const flushInlineGroup = (end: number) => {
    if (inlineGroupStart >= end) return;

    let plainTextOnly = true;
    for (let index = inlineGroupStart; index < end; index += 1) {
      plainTextOnly = plainTextOnly && isPlainTextInline(children[index]!);
    }
    const textStyle = [baseStyles.text, nodeStyles?.text, runTextStyle];

    if (
      plainTextOnly &&
      !renderers.text &&
      !renderers.soft_break &&
      !renderers.line_break
    ) {
      const inlineText = getPlainTextInline(children, inlineGroupStart, end);
      elements.push(
        childParentIsText ? (
          inlineText
        ) : (
          <Text key={`inline-group-${elements.length}`} style={textStyle}>
            {inlineText}
          </Text>
        ),
      );
      return;
    }

    const renderedNodes: ReactNode[] = [];
    for (let index = inlineGroupStart; index < end; index += 1) {
      const child = children[index]!;
      renderedNodes.push(
        <NodeRenderer
          key={`${child.type}-${index}`}
          node={child}
          depth={depth + 1}
          inListItem={childInListItem}
          parentIsText
        />,
      );
    }

    const key = `inline-group-${elements.length}`;
    elements.push(
      childParentIsText ? (
        <Fragment key={key}>{renderedNodes}</Fragment>
      ) : (
        <MarkdownText
          key={key}
          style={textStyle}
          mathLabel={readMathTextLabel(children, inlineGroupStart, end)}
        >
          {renderedNodes}
        </MarkdownText>
      ),
    );
  };

  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]!;
    if (isInline(child.type)) continue;

    flushInlineGroup(index);
    inlineGroupStart = index + 1;
    elements.push(
      <NodeRenderer
        key={`${child.type}-${index}`}
        node={child}
        depth={depth + 1}
        inListItem={childInListItem}
        parentIsText={childParentIsText}
      />,
    );
  }

  flushInlineGroup(children.length);
  return elements;
};

const NodeRendererComponent: FC<NodeRendererProps> = ({
  node,
  depth,
  inListItem,
  parentIsText = false,
}) => {
  const { renderers, theme, styles: nodeStyles } = useMarkdownContext();
  const baseStyles = getBaseStyles(theme);

  const renderChildren = (
    children?: readonly MarkdownNode[],
    childInListItem = false,
    childParentIsText = false,
  ): ReactNode =>
    renderChildNodes({
      children,
      childInListItem,
      childParentIsText,
      depth,
      renderers,
      baseStyles,
      nodeStyles,
    });

  const customRenderer = renderers[node.type] as CustomRenderer | undefined;
  if (customRenderer) {
    const childrenRendered = renderChildren(
      node.children,
      inListItem,
      parentIsText,
    );

    const baseProps = {
      node,
      children: childrenRendered,
      Renderer: NodeRenderer,
    };

    const enhancedProps = {
      ...baseProps,
      ...(node.type === "heading" && {
        level: (node.level ?? 1) as 1 | 2 | 3 | 4 | 5 | 6,
      }),
      ...(node.type === "link" && {
        href: node.href ?? "",
        ...(node.title ? { title: node.title } : {}),
      }),
      ...(node.type === "image" && {
        url: node.href ?? "",
        ...(node.alt ? { alt: node.alt } : {}),
        ...(node.title ? { title: node.title } : {}),
      }),
      ...(node.type === "code_block" && {
        content: getRenderableText(node),
        ...(node.language ? { language: node.language } : {}),
      }),
      ...(node.type === "code_inline" && { content: node.content ?? "" }),
      ...((node.type === "math_inline" || node.type === "math_block") && {
        content: getRenderableText(node),
      }),
      ...(node.type === "list" && {
        ordered: node.ordered ?? false,
        ...(node.start === undefined ? {} : { start: node.start }),
      }),
      ...(node.type === "task_list_item" && { checked: node.checked ?? false }),
    };

    const result = customRenderer(enhancedProps);
    if (result !== undefined) {
      return result as ReactElement | null;
    }
  }

  switch (node.type) {
    case "document": {
      const blocks = node.children;
      if (blocks && canGroupDocumentBlocks(blocks, nodeStyles?.document)) {
        const groups: ReactNode[] = [];
        for (let start = 0; start < blocks.length; start += BLOCK_GROUP_SIZE) {
          groups.push(
            <BlockGroup
              key={start}
              nodes={blocks}
              start={start}
              end={Math.min(start + BLOCK_GROUP_SIZE, blocks.length)}
              depth={depth}
            />,
          );
        }
        return <View style={baseStyles.document}>{groups}</View>;
      }
      return (
        <View style={[baseStyles.document, nodeStyles?.document]}>
          {renderChildren(node.children, false, false)}
        </View>
      );
    }

    case "heading": {
      const headingLabel = readMathTextLabel(node.children);
      return (
        <Heading
          level={node.level ?? 1}
          {...(headingLabel === undefined ? {} : { mathLabel: headingLabel })}
          {...(nodeStyles?.heading ? { style: nodeStyles.heading } : {})}
        >
          {renderChildren(node.children, inListItem, true)}
        </Heading>
      );
    }

    case "paragraph": {
      // Display math is a view, so a paragraph that holds it lays out its
      // blocks in a view and gives each text run the paragraph's text style.
      if (node.children?.some((child) => child.type === "math_block")) {
        const { view, text } = splitParagraphStyle(nodeStyles?.paragraph);
        return (
          <Paragraph inListItem={inListItem} style={view}>
            {renderChildNodes({
              children: node.children,
              childInListItem: inListItem,
              childParentIsText: false,
              depth,
              renderers,
              baseStyles,
              nodeStyles,
              runTextStyle: text,
            })}
          </Paragraph>
        );
      }
      return (
        <MarkdownText
          style={[
            baseStyles.text,
            nodeStyles?.text,
            inListItem ? undefined : { marginBottom: theme.spacing.l },
            nodeStyles?.paragraph,
          ]}
          mathLabel={readMathTextLabel(node.children)}
        >
          {renderChildren(node.children, inListItem, true)}
        </MarkdownText>
      );
    }

    case "text":
      if (parentIsText) {
        return node.content ?? "";
      }
      return (
        <Text style={[baseStyles.text, nodeStyles?.text]}>{node.content}</Text>
      );

    case "bold":
      return (
        <Text style={[baseStyles.bold, nodeStyles?.bold]}>
          {renderChildren(node.children, inListItem, true)}
        </Text>
      );

    case "italic":
      return (
        <Text style={[baseStyles.italic, nodeStyles?.italic]}>
          {renderChildren(node.children, inListItem, true)}
        </Text>
      );

    case "strikethrough":
      return (
        <Text style={[baseStyles.strikethrough, nodeStyles?.strikethrough]}>
          {renderChildren(node.children, inListItem, true)}
        </Text>
      );

    case "link":
      return (
        <Link
          href={node.href ?? ""}
          {...(nodeStyles?.link ? { style: nodeStyles.link } : {})}
        >
          {renderChildren(node.children, inListItem, true)}
        </Link>
      );

    case "image":
      return (
        <Image
          url={node.href ?? ""}
          {...(node.title ? { title: node.title } : {})}
          {...(node.alt ? { alt: node.alt } : {})}
          {...(nodeStyles?.image ? { style: nodeStyles.image } : {})}
        />
      );

    case "code_inline":
      return (
        <InlineCode
          {...(nodeStyles?.code_inline
            ? { style: nodeStyles.code_inline }
            : {})}
        >
          {node.content}
        </InlineCode>
      );

    case "code_block":
      return (
        <CodeBlock
          content={getRenderableText(node)}
          {...(node.language ? { language: node.language } : {})}
          {...(nodeStyles?.code_block ? { style: nodeStyles.code_block } : {})}
        />
      );

    case "blockquote":
      return (
        <Blockquote
          {...(nodeStyles?.blockquote
            ? { style: nodeStyles.blockquote }
            : {})}
        >
          {renderChildren(node.children, inListItem, false)}
        </Blockquote>
      );

    case "horizontal_rule":
      return (
        <HorizontalRule
          {...(nodeStyles?.horizontal_rule
            ? { style: nodeStyles.horizontal_rule }
            : {})}
        />
      );

    case "line_break":
      return parentIsText ? "\n" : <Text>{"\n"}</Text>;

    case "soft_break":
      return parentIsText ? " " : <Text> </Text>;

    case "math_inline": {
      const mathContent = normalizeInlineMathContent(getRenderableText(node));
      if (!mathContent) return null;
      return (
        <MathInline
          content={mathContent}
          {...(nodeStyles?.math_inline
            ? { style: nodeStyles.math_inline }
            : {})}
        />
      );
    }

    case "math_block":
      return (
        <MathBlock
          content={getRenderableText(node)}
          {...(nodeStyles?.math_block ? { style: nodeStyles.math_block } : {})}
        />
      );

    case "html_inline":
      return (
        <HtmlInline
          {...(node.content ? { content: node.content } : {})}
          {...(nodeStyles?.html_inline ? { style: nodeStyles.html_inline } : {})}
        />
      );

    case "html_block":
      return (
        <HtmlBlock
          {...(node.content ? { content: node.content } : {})}
          {...(nodeStyles?.html_block ? { style: nodeStyles.html_block } : {})}
        />
      );

    case "list":
      return (
        <List
          ordered={node.ordered ?? false}
          depth={depth}
          {...(node.start === undefined ? {} : { start: node.start })}
          {...(nodeStyles?.list ? { style: nodeStyles.list } : {})}
        >
          {node.children?.map((child, index) => {
            if (child.type === "task_list_item") {
              return (
                <NodeRenderer
                  key={index}
                  node={child}
                  depth={depth + 1}
                  inListItem={true}
                  parentIsText={false}
                />
              );
            }
            return (
              <ListItem
                key={index}
                index={index}
                ordered={node.ordered ?? false}
                start={node.start ?? 1}
                {...(nodeStyles?.list_item ? { style: nodeStyles.list_item } : {})}
              >
                <NodeRenderer
                  node={child}
                  depth={depth + 1}
                  inListItem={true}
                  parentIsText={false}
                />
              </ListItem>
            );
          })}
        </List>
      );

    case "list_item":
      return <>{renderChildren(node.children, true, false)}</>;

    case "task_list_item":
      return (
        <TaskListItem
          checked={node.checked ?? false}
          {...(nodeStyles?.task_list_item
            ? { style: nodeStyles.task_list_item }
            : {})}
        >
          {renderChildren(node.children, true, false)}
        </TaskListItem>
      );

    case "table":
      return (
        <TableRenderer
          node={node}
          Renderer={NodeRenderer}
          {...(nodeStyles?.table ? { style: nodeStyles.table } : {})}
        />
      );

    case "table_cell":
      return <TableCell node={node} Renderer={NodeRenderer} />;

    default:
      return null;
  }
};

export const NodeRenderer = memo(NodeRendererComponent, (previousProps, nextProps) => {
  return (
    previousProps.node === nextProps.node &&
    previousProps.depth === nextProps.depth &&
    previousProps.inListItem === nextProps.inListItem &&
    previousProps.parentIsText === nextProps.parentIsText
  );
}) as FC<NodeRendererProps>;

const BLOCK_GROUP_SIZE = 32;

// Never add a block-count threshold here: a document that switches between
// the flat and the grouped tree while it grows remounts every block.
const canGroupDocumentBlocks = (
  blocks: readonly MarkdownNode[],
  documentStyle: unknown,
): boolean => {
  if (documentStyle) return false;
  for (const block of blocks) {
    if (isInline(block.type)) return false;
  }
  return true;
};

type BlockGroupProps = {
  nodes: readonly MarkdownNode[];
  start: number;
  end: number;
  depth: number;
};

const BlockGroupComponent: FC<BlockGroupProps> = ({ nodes, start, end, depth }) => {
  const elements: ReactNode[] = [];
  for (let index = start; index < end; index += 1) {
    const child = nodes[index]!;
    elements.push(
      <NodeRenderer
        key={`${child.type}-${index}`}
        node={child}
        depth={depth + 1}
        inListItem={false}
        parentIsText={false}
      />,
    );
  }
  return <View>{elements}</View>;
};

const BlockGroup = memo(BlockGroupComponent, (previousProps, nextProps) => {
  if (
    previousProps.start !== nextProps.start ||
    previousProps.end !== nextProps.end ||
    previousProps.depth !== nextProps.depth
  ) {
    return false;
  }
  for (let index = nextProps.start; index < nextProps.end; index += 1) {
    if (previousProps.nodes[index] !== nextProps.nodes[index]) return false;
  }
  return true;
});

export type BaseStyles = ReturnType<typeof createBaseStyles>;

export const createBaseStyles = (theme: MarkdownTheme) =>
  StyleSheet.create({
    container: {
      width: "100%",
      maxWidth: "100%",
      flexShrink: 1,
    },
    virtualizedList: {
      flex: 1,
    },
    document: {
      width: "100%",
      maxWidth: "100%",
      flexShrink: 1,
    },
    errorText: {
      color: "#f87171",
      fontSize: 14,
      fontFamily: getMonoFontFamily(theme),
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
    text: {
      color: theme.colors.text,
      fontSize: theme.fontSizes.m,
      lineHeight: theme.fontSizes.m * 1.6,
      fontFamily: theme.fontFamilies.regular,
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
    bold: {
      fontWeight: "700",
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
    italic: {
      fontStyle: "italic",
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
    strikethrough: {
      textDecorationLine: "line-through",
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
  });

export const getBaseStyles = createThemedStyles(createBaseStyles);
