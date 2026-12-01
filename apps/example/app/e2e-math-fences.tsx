import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Markdown,
  darkMarkdownTheme,
  type MarkdownNode,
} from "react-native-nitro-markdown";
import { mathRenderers } from "react-native-nitro-markdown/math";

// Issue 107: content on the opening or closing `$$` line shifted every later
// fence, and the rest of the message rendered as math.
const ISSUE_TAIL = [
  "",
  "Comme $x^2\\geq0$, on a $z\\geq0$.",
  "",
  "Pour $z=2$ :",
  "",
  "$$",
  "x^2+2y^2=2 \\Longleftrightarrow \\frac{x^2}{2}+y^2=1.",
  "$$",
  "",
  "La courbe de niveau est une ellipse.",
  "",
  "### Méthode",
  "",
  "1. Un",
  "2. Deux",
].join("\n");

const OPENER_MARKDOWN = `On pose :\n\n$$z = x^2+2y^2\n$$\n${ISSUE_TAIL}`;
const CLOSER_MARKDOWN = `On pose :\n\n$$\nz = x^2+2y^2$$\n${ISSUE_TAIL}`;

type Counts = { blocks: number; headings: number; lists: number; swallowed: number };

const PROSE = ["Comme", "courbe", "Méthode"];

const countNodes = (root: MarkdownNode): Counts => {
  const counts: Counts = { blocks: 0, headings: 0, lists: 0, swallowed: 0 };
  const pending: MarkdownNode[] = [root];
  while (pending.length > 0) {
    const current = pending.pop()!;
    if (current.type === "math_block") {
      counts.blocks += 1;
      const text = (current.children ?? []).map((child) => child.content ?? "").join("");
      if (PROSE.some((word) => text.includes(word))) counts.swallowed += 1;
    }
    if (current.type === "heading") counts.headings += 1;
    if (current.type === "list") counts.lists += 1;
    if (current.children) pending.push(...current.children);
  }
  return counts;
};

const label = (counts: readonly (Counts | null)[]): string => {
  if (counts.some((value) => value === null)) return "math-fences:pending;";
  const total = (key: keyof Counts) =>
    counts.reduce((sum, value) => sum + (value?.[key] ?? 0), 0);
  return `math-fences:blocks=${total("blocks")};headings=${total("headings")};lists=${total("lists")};swallowed=${total("swallowed")};`;
};

export default function MathFencesScreen() {
  const insets = useSafeAreaInsets();
  const [opener, setOpener] = useState<Counts | null>(null);
  const [closer, setCloser] = useState<Counts | null>(null);
  const onOpener = useCallback(({ ast }: { ast: MarkdownNode }) => setOpener(countNodes(ast)), []);
  const onCloser = useCallback(({ ast }: { ast: MarkdownNode }) => setCloser(countNodes(ast)), []);
  const probe = label([opener, closer]);

  return (
    <ScrollView
      testID="e2e-math-fences-screen"
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
    >
      <View testID="math-fences-probe" accessible accessibilityLabel={probe} style={styles.probe} />
      <Text style={styles.token}>{probe}</Text>
      <Text style={styles.caption}>Content on the opening $$ line</Text>
      <Markdown theme={darkMarkdownTheme} renderers={mathRenderers} onParseComplete={onOpener}>
        {OPENER_MARKDOWN}
      </Markdown>
      <Text style={styles.caption}>Content on the closing $$ line</Text>
      <Markdown theme={darkMarkdownTheme} renderers={mathRenderers} onParseComplete={onCloser}>
        {CLOSER_MARKDOWN}
      </Markdown>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0f0b1e" },
  content: { paddingHorizontal: 16, paddingBottom: 48, gap: 8 },
  probe: { height: 1 },
  caption: { color: "#a78bfa", fontSize: 12, fontFamily: "Menlo" },
  token: { color: "#94a3b8", fontFamily: "Menlo", fontSize: 12 },
});
