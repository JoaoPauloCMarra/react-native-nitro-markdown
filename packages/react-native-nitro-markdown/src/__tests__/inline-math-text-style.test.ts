import { createElement } from "react";
import { Platform, Text } from "react-native";
import {
  act,
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from "react-test-renderer";
import { MarkdownContext, type CustomRenderers } from "../MarkdownContext";
import type { MarkdownNode } from "../headless";
import { mathRenderers } from "../math";
import { NodeRenderer } from "../node-renderer";
import { MarkdownText } from "../renderers/markdown-text";
import { darkMarkdownTheme, type NodeStyleOverrides } from "../theme";
import { spyOnConsoleErrorIgnoringRendererDeprecation } from "./console-spy";
import { hostType } from "./host-type";

// Natural metrics: 10 dp per character wide, one font size tall, 4 dp of
// depth. "\tall" is 60 dp tall with 20 dp of depth; "\bad" does not parse.
jest.mock("ratex-react-native", () => ({
  RaTeXView: "RaTeXView",
  getTexMetrics: (latex: string, fontSize: number) => {
    if (latex === "\\bad") return null;
    if (latex === "\\tall") return { width: 50, height: 60, depth: 20 };
    return { width: latex.length * 10, height: fontSize, depth: 4 };
  },
}));

const textStyleKeys = ["color", "fontSize", "lineHeight"] as const;

const readStyle = (style: unknown, key: string): unknown => {
  if (!style) return undefined;
  if (Array.isArray(style)) {
    let value: unknown;
    for (const entry of style) value = readStyle(entry, key) ?? value;
    return value;
  }
  return (style as Record<string, unknown>)[key];
};

// The value a host Text shows for `key`: its own style, then the styles of
// the Text elements around it, up to the first host element that is not Text.
const shownStyle = (node: ReactTestInstance) => {
  const shown: Record<string, unknown> = {};
  for (const key of textStyleKeys) {
    let current: ReactTestInstance | null = node;
    while (current && shown[key] === undefined) {
      if (typeof current.type === "string") {
        if (current.type !== hostType("Text")) break;
        shown[key] = readStyle(current.props.style, key);
      }
      current = current.parent;
    }
  }
  return shown;
};

// The host Text that draws `content`.
const textFor = (renderer: ReactTestRenderer, content: string) => {
  const matches = renderer.root.findAll((node) =>
    node.children.some((child) => child === content),
  );
  expect(matches).toHaveLength(1);
  let current: ReactTestInstance | null = matches[0]!;
  while (current && current.type !== hostType("Text")) current = current.parent;
  expect(current).not.toBeNull();
  return current!;
};

// Where measureLayout puts every host view: its top in the measured box.
let measuredTop = 0;
const createNodeMock = () => ({
  measureLayout: (_relativeTo: unknown, onSuccess: (x: number, y: number) => void) =>
    onSuccess(0, measuredTop),
});

const render = (
  node: MarkdownNode,
  renderers: CustomRenderers,
  styles?: NodeStyleOverrides,
) => {
  let renderer: ReactTestRenderer | undefined;
  const consoleErrorSpy = spyOnConsoleErrorIgnoringRendererDeprecation();
  try {
    act(() => {
      renderer = create(
        createElement(
          MarkdownContext.Provider,
          {
            value: {
              renderers,
              theme: darkMarkdownTheme,
              stylingStrategy: "opinionated",
              ...(styles ? { styles } : {}),
            },
          },
          createElement(NodeRenderer, { node, depth: 0, inListItem: false }),
        ),
        { createNodeMock },
      );
    });
  } finally {
    consoleErrorSpy.mockRestore();
  }
  return renderer!;
};

const baseTextStyle = {
  color: darkMarkdownTheme.colors.text,
  fontSize: darkMarkdownTheme.fontSizes.m,
  lineHeight: darkMarkdownTheme.fontSizes.m * 1.6,
};

const text = (content: string) => ({ type: "text", content }) as const;
const math = (content: string) => ({ type: "math_inline", content }) as const;

// A tight list: md4c puts the inline nodes straight into the list item.
const tightList = {
  type: "list",
  ordered: true,
  start: 1,
  children: [
    { type: "list_item", children: [text("Show "), math("x_n \\ge 0"), text(" first.")] },
    { type: "list_item", children: [text("No math here.")] },
  ],
} as MarkdownNode;

describe("text next to inline math", () => {
  it("gives a custom text renderer the base text style in a list item with math", () => {
    const renderers = {
      ...mathRenderers,
      text: ({ node }: { node: MarkdownNode }) => createElement(Text, null, node.content),
    } satisfies CustomRenderers;

    const renderer = render(tightList, renderers);

    expect(shownStyle(textFor(renderer, "No math here."))).toEqual(baseTextStyle);
    expect(shownStyle(textFor(renderer, "Show "))).toEqual(baseTextStyle);
    expect(shownStyle(textFor(renderer, " first."))).toEqual(baseTextStyle);
  });

  it("gives bold text the base text style in a paragraph with math", () => {
    const renderer = render(
      {
        type: "paragraph",
        children: [
          { type: "bold", children: [text("Strong")] },
          text(" then "),
          math("y"),
        ],
      } as MarkdownNode,
      mathRenderers,
    );

    expect(shownStyle(textFor(renderer, "Strong"))).toEqual(baseTextStyle);
    expect(shownStyle(textFor(renderer, " then "))).toEqual(baseTextStyle);
  });

  it("puts formulas inside the paragraph Text, on the text baseline", () => {
    const renderer = render(
      {
        type: "paragraph",
        children: [
          text("See "),
          { type: "link", href: "https://example.com", children: [text("doc")] },
          text(" "),
          math("a"),
          math("b"),
          { type: "code_inline", content: "f()" },
          text(" end"),
          { type: "bold", children: [math("c")] },
        ],
      } as MarkdownNode,
      mathRenderers,
    );

    const paragraph = outerText(textFor(renderer, "See "));
    for (const content of ["doc", "f()", " end"]) {
      expect(outerText(textFor(renderer, content))).toBe(paragraph);
    }
    expect(shownStyle(paragraph)).toEqual(baseTextStyle);

    const formulas = renderer.root.findAll((node) => node.type === hostType("RaTeXView"));
    expect(formulas.map((formula) => formula.props.latex)).toEqual(["a", "b", "c"]);
    for (const formula of formulas) {
      expect(outerText(formula)).toBe(paragraph);
      expect(formula.props.fontSize).toBe(darkMarkdownTheme.fontSizes.l);
      expect(formula.props.color).toBe(darkMarkdownTheme.colors.text);
      const box = formula.parent!;
      expect(box.props.accessibilityLabel).toBe(formula.props.latex);
      expect(readStyle(box.props.style, "transform")).toEqual([{ translateY: 4 }]);
    }
  });

  it("sizes and colors a formula from the heading around it", () => {
    const renderer = render(
      { type: "heading", level: 2, children: [text("Title "), math("x")] } as MarkdownNode,
      mathRenderers,
    );
    const [formula] = renderer.root.findAll((node) => node.type === hostType("RaTeXView"));
    expect(formula!.props.fontSize).toBeCloseTo(
      (darkMarkdownTheme.fontSizes.l * darkMarkdownTheme.fontSizes.h2) /
        darkMarkdownTheme.fontSizes.m,
    );
    expect(formula!.props.color).toBe(darkMarkdownTheme.colors.heading);
  });

  it("scales a formula that is wider than its text", () => {
    const renderer = render(
      { type: "paragraph", children: [text("Wide "), math("x_1 + x_2 + x_3")] } as MarkdownNode,
      mathRenderers,
    );
    const paragraph = outerText(textFor(renderer, "Wide "));
    act(() => {
      paragraph.props.onLayout({ nativeEvent: { layout: { width: 77 } } });
    });

    // 15 characters: 150 dp wide at 18 dp; 77 dp less 2 dp of margin is half.
    const formula = () =>
      renderer.root.findAll((node) => node.type === hostType("RaTeXView"))[0]!;
    expect(formula().props.fontSize).toBe(9);
    expect(readStyle(formula().parent!.props.style, "transform")).toEqual([
      { translateY: 2 },
    ]);

    // A Text that takes its content's width gets narrower after the formula
    // scales down; that must not scale the formula again.
    act(() => {
      paragraph.props.onLayout({ nativeEvent: { layout: { width: 40 } } });
    });
    expect(formula().props.fontSize).toBe(9);
  });

  it("does not fit formulas to the width of a table cell", () => {
    const renderer = render(
      {
        type: "table",
        children: [
          {
            type: "table_head",
            children: [
              {
                type: "table_row",
                children: [{ type: "table_cell", isHeader: true, children: [text("H")] }],
              },
            ],
          },
          {
            type: "table_body",
            children: [
              {
                type: "table_row",
                children: [
                  { type: "table_cell", children: [text("Cell "), math("x_1 + x_2")] },
                ],
              },
            ],
          },
        ],
      } as MarkdownNode,
      mathRenderers,
    );
    for (const cellText of renderer.root.findAll(
      (node) => node.type === hostType("Text") && node.children.includes("Cell "),
    )) {
      expect(cellText.props.onLayout).toBeUndefined();
    }
    act(() => renderer.unmount());
  });

  it("lets the lines grow around a formula taller than the line", () => {
    const renderer = render(
      { type: "paragraph", children: [text("Root "), math("\\tall"), text(" end")] } as MarkdownNode,
      mathRenderers,
    );
    const paragraph = outerText(textFor(renderer, "Root "));
    expect(readStyle(paragraph.props.style, "lineHeight")).toBeUndefined();
    expect("lineHeight" in (paragraph.props.style as object)).toBe(false);
    expect(readStyle(paragraph.props.style, "fontSize")).toBe(baseTextStyle.fontSize);

    // The depth is more than the room below the baseline (a fifth of 16).
    const [formula] = renderer.root.findAll((node) => node.type === hostType("RaTeXView"));
    expect(readStyle(formula!.parent!.props.style, "transform")).toEqual([
      { translateY: 3.2 },
    ]);
  });

  it("moves a list marker to the baseline of the first line beside it", () => {
    const list = {
      type: "list",
      ordered: false,
      children: [{ type: "list_item", children: [text("Root "), math("\\tall")] }],
    } as MarkdownNode;
    const layoutEvent = (baseline: number) => ({
      nativeEvent: { lines: [{ y: 0, ascender: baseline, descender: 4, capHeight: 11 }] },
    });
    const marker = (renderer: ReactTestRenderer) => textFor(renderer, "•");
    const firstLine = (renderer: ReactTestRenderer, baseline: number) => {
      act(() => {
        outerText(textFor(renderer, "Root ")).props.onTextLayout(layoutEvent(baseline));
      });
      return readStyle(marker(renderer).props.style, "marginTop");
    };
    const lineHeight = baseTextStyle.lineHeight;

    measuredTop = 0;
    const renderer = render(list, mathRenderers);
    // Until the marker reports, a line of the theme line height puts the
    // baseline half a cap height below its middle.
    expect(marker(renderer).props.onTextLayout).toBeUndefined();
    expect(firstLine(renderer, 40)).toBeCloseTo(40 - (lineHeight + 11) / 2);

    // Then the marker's own baseline is the reference.
    act(() => {
      marker(renderer).props.onTextLayout(layoutEvent(18));
    });
    expect(readStyle(marker(renderer).props.style, "marginTop")).toBe(22);
    expect(firstLine(renderer, 12)).toBe(-6);
    expect(firstLine(renderer, 18.2)).toBeUndefined();

    // A block that arrives above the text takes the marker's line back.
    expect(firstLine(renderer, 40)).toBe(22);
    measuredTop = 30;
    expect(firstLine(renderer, 40)).toBeUndefined();
    // Back at the top, the old marker baseline is not reused.
    measuredTop = 0;
    expect(firstLine(renderer, 40)).toBeCloseTo(40 - (lineHeight + 11) / 2);

    // Text below the top of the item is not next to the marker.
    measuredTop = 30;
    const lower = render(list, mathRenderers);
    expect(firstLine(lower, 40)).toBeUndefined();
    measuredTop = 0;
  });

  it("draws formulas at the OS text size, as the text around them", () => {
    const { useWindowDimensions } = jest.requireMock<{ useWindowDimensions: jest.Mock }>(
      "react-native",
    );
    const defaultWindow = useWindowDimensions();
    useWindowDimensions.mockReturnValue({ ...defaultWindow, fontScale: 2 });
    try {
      const renderer = render(
        { type: "paragraph", children: [text("Big "), math("y")] } as MarkdownNode,
        mathRenderers,
      );
      const [formula] = renderer.root.findAll((node) => node.type === hostType("RaTeXView"));
      expect(formula!.props.fontSize).toBe(darkMarkdownTheme.fontSizes.l * 2);
    } finally {
      useWindowDimensions.mockReturnValue(defaultWindow);
    }
  });

  it("settles on one layout when the style line height is tighter than the font", () => {
    // 22.5 dp formula, 18.5 dp above the baseline: it does not fit a 20 dp
    // line, but fits the 24 dp natural line that replaces it.
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const renderer = render(
        { type: "paragraph", children: [text("Tight "), math("y")] } as MarkdownNode,
        mathRenderers,
        { paragraph: { fontSize: 20, lineHeight: 20 } },
      );
      const paragraph = outerText(textFor(renderer, "Tight "));
      expect("lineHeight" in (paragraph.props.style as object)).toBe(false);
      const updateLoops = errors.mock.calls.filter(([message]) =>
        String(message).includes("Maximum update depth"),
      );
      expect(updateLoops).toEqual([]);
    } finally {
      errors.mockRestore();
    }
  });

  it("keeps the line height around formulas that fit the line", () => {
    const renderer = render(
      { type: "paragraph", children: [text("Small "), math("y")] } as MarkdownNode,
      mathRenderers,
    );
    expect(
      readStyle(outerText(textFor(renderer, "Small ")).props.style, "lineHeight"),
    ).toBe(baseTextStyle.lineHeight);
  });

  it("shows a formula that does not parse as code text", () => {
    const renderer = render(
      { type: "paragraph", children: [text("Bad "), math("\\bad"), text(" end")] } as MarkdownNode,
      mathRenderers,
    );
    expect(renderer.root.findAll((node) => node.type === hostType("RaTeXView"))).toHaveLength(0);
    expect(outerText(textFor(renderer, "\\bad"))).toBe(outerText(textFor(renderer, "Bad ")));
  });

  it("applies styles.text and styles.paragraph to paragraph text, with or without math", () => {
    const styles = {
      text: { color: "#fbbf24", letterSpacing: 1 },
      paragraph: { color: "#22d3ee", marginBottom: 7 },
    };
    for (const children of [
      [text("Plain paragraph.")],
      [text("Math paragraph "), math("y")],
    ]) {
      const renderer = render(
        { type: "paragraph", children } as MarkdownNode,
        mathRenderers,
        styles,
      );
      const paragraph = outerText(textFor(renderer, children[0]!.content));
      expect(readStyle(paragraph.props.style, "color")).toBe("#22d3ee");
      expect(readStyle(paragraph.props.style, "letterSpacing")).toBe(1);
      expect(readStyle(paragraph.props.style, "marginBottom")).toBe(7);
    }
  });

  it("splits styles.paragraph between the view and the text when it holds display math", () => {
    const renderer = render(
      {
        type: "paragraph",
        children: [text("Before "), { type: "math_block", content: "a^2" }, text(" after")],
      } as MarkdownNode,
      mathRenderers,
      { paragraph: { color: "#22d3ee", marginBottom: 7 } },
    );
    for (const content of ["Before ", " after"]) {
      const run = outerText(textFor(renderer, content));
      expect(readStyle(run.props.style, "color")).toBe("#22d3ee");
      expect(readStyle(run.props.style, "marginBottom")).toBeUndefined();
      expect(readStyle(run.parent!.props.style, "marginBottom")).toBe(7);
    }
  });

  it("keeps styles.text out of headings", () => {
    const renderer = render(
      { type: "heading", level: 1, children: [text("Title")] } as MarkdownNode,
      {},
      { text: { color: "#fbbf24" } },
    );
    expect(readStyle(textFor(renderer, "Title").props.style, "color")).toBe(
      darkMarkdownTheme.colors.heading,
    );
  });

  // iOS reads a view inside text as an object placeholder, so the text says
  // the formulas itself. Android reads the formula views.
  it("gives text with formulas a spoken label on iOS only", () => {
    const paragraph = {
      type: "paragraph",
      children: [
        text("See "),
        { type: "link", href: "https://example.com", children: [text("doc")] },
        { type: "soft_break" },
        { type: "code_inline", content: "f()" },
        text(" and "),
        { type: "bold", children: [math("x_1 > 0")] },
        { type: "line_break" },
        text("end "),
        math("$y$"),
        { type: "html_inline", content: "<sub>" },
      ],
    } as MarkdownNode;
    const heading = { type: "heading", level: 2, children: [text("Title "), math("x")] } as MarkdownNode;
    const cell = { type: "table_cell", children: [math("u_n"), text(" et texte")] } as MarkdownNode;
    const plain = { type: "paragraph", children: [text("No math")] } as MarkdownNode;
    const label = (node: MarkdownNode, content: string) =>
      outerText(textFor(render(node, mathRenderers), content)).props;

    expect(label(paragraph, "See ").accessibilityLabel).toBe(
      "See doc f() and x_1 > 0\nend y<sub>",
    );
    expect(label(heading, "Title ")).toMatchObject({
      accessibilityLabel: "Title x",
      accessibilityRole: "header",
    });
    expect(label(cell, " et texte").accessibilityLabel).toBe("u_n et texte");
    expect(label(plain, "No math").accessibilityLabel).toBeUndefined();

    let own: ReactTestRenderer | undefined;
    act(() => {
      own = create(
        createElement(
          MarkdownText,
          { mathLabel: "x", accessibilityLabel: "Own label" },
          "Text",
        ),
      );
    });
    expect(own!.root.findByType(Text).props.accessibilityLabel).toBe("Own label");

    jest.replaceProperty(Platform, "OS", "android");
    try {
      expect(label(paragraph, "See ").accessibilityLabel).toBeUndefined();
    } finally {
      jest.restoreAllMocks();
    }
  });
});

// The outermost host Text around `node`.
function outerText(node: ReactTestInstance) {
  let outer: ReactTestInstance | null = null;
  for (let current: ReactTestInstance | null = node; current; current = current.parent) {
    if (typeof current.type !== "string") continue;
    if (current.type !== hostType("Text")) {
      if (outer) break;
      continue;
    }
    outer = current;
  }
  expect(outer).not.toBeNull();
  return outer!;
}

