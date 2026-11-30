import { createElement } from "react";
import { Text } from "react-native";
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
import { darkMarkdownTheme } from "../theme";
import { spyOnConsoleErrorIgnoringRendererDeprecation } from "./console-spy";
import { hostType } from "./host-type";

jest.mock("ratex-react-native", () => ({ RaTeXView: "RaTeXView" }));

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

const render = (node: MarkdownNode, renderers: CustomRenderers) => {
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
            },
          },
          createElement(NodeRenderer, { node, depth: 0, inListItem: false }),
        ),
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

  it("keeps math outside Text and inline nodes between formulas in one Text", () => {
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
          math("c"),
        ],
      } as MarkdownNode,
      mathRenderers,
    );

    const formulas = renderer.root.findAll((node) => node.type === hostType("RaTeXView"));
    expect(formulas).toHaveLength(3);
    for (const formula of formulas) {
      for (let parent = formula.parent; parent; parent = parent.parent) {
        expect(parent.type).not.toBe(hostType("Text"));
      }
    }

    // The outermost Text around `content`: one per run of text between formulas.
    const runFor = (content: string) => {
      let run = textFor(renderer, content);
      for (let parent = run.parent; parent; parent = parent.parent) {
        if (typeof parent.type !== "string") continue;
        if (parent.type !== hostType("Text")) break;
        run = parent;
      }
      return run;
    };
    const firstRun = runFor("See ");
    const lastRun = runFor(" end");
    expect(runFor("doc")).toBe(firstRun);
    expect(runFor("f()")).toBe(lastRun);
    expect(firstRun).not.toBe(lastRun);
    expect(shownStyle(firstRun)).toEqual(baseTextStyle);
    expect(shownStyle(lastRun)).toEqual(baseTextStyle);

    const groupRuns = firstRun.parent!.children.filter(
      (child) => typeof child !== "string" && child.type === hostType("Text"),
    );
    expect(groupRuns).toEqual([firstRun, lastRun]);
  });
});
