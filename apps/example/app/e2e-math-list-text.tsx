import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Markdown,
  darkMarkdownTheme,
  type CustomRenderers,
  type MarkdownNode,
} from "react-native-nitro-markdown";
import { mathRenderers } from "react-native-nitro-markdown/math";

// Issue 104: text next to inline math in a list item lost the base text style.
const ISSUE_MARKDOWN = [
  "1. Montrer la positivité, puis utiliser AM-GM pour obtenir $x_n \\ge \\sqrt{2}$.",
  "2. Étudier $x_{n+1} - x_n$ pour prouver la monotonie.",
  "3. Passer à la limite dans la relation de récurrence.",
  "",
  "- Initialement, $x_1 > 0$.",
  "- Supposons $x_n > 0$. Alors $\\frac{2}{x_n} > 0$, donc",
  "",
  "Paragraphe avec **gras** à côté de $y^2$ et du texte.",
].join("\n");

// Inline math in every text context, plus formulas that are tall, wide or
// invalid.
const EDGE_MARKDOWN = [
  "## Titre avec $x_n$ et $\\frac{a}{b}$",
  "",
  "Un **gras avec $y^2$ dedans**, un [lien $a_b$](https://example.com) et `code` puis $\\sqrt{\\frac{a+b}{c+d}}$ haut.",
  "",
  "Large : $x_1 + x_2 + x_3 + x_4 + x_5 + x_6 + x_7 + x_8 + x_9 + x_{10} + x_{11} + x_{12} + x_{13}$ fin.",
  "",
  "Inline math should settle into the text flow as tokens arrive: $E = mc^2$ and $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$.",
  "",
  "Invalide : $\\frac{a}{$ reste du texte.",
  "",
  "| Terme | Valeur |",
  "| --- | --- |",
  "| $u_n$ | $\\frac{1}{n^2}$ et texte |",
  "",
  "> Citation avec $e^{i\\pi} + 1 = 0$ dedans.",
  "",
  "- [x] Tâche $\\frac{a}{b}$ faite",
  "- [ ] Tâche simple",
  "",
  "1. Élément large",
  "",
  "   $\\sqrt{\\frac{a+b}{c+d}}$ en tête de paragraphe.",
  "",
  "Avant",
  "$$",
  "\\int_0^1 x^2 \\, dx = \\frac{1}{3}",
  "$$",
  "après le bloc.",
].join("\n");

const STYLED = {
  text: { letterSpacing: 0.3 },
  paragraph: { color: "#fbbf24", marginBottom: 20 },
} as const;

const BACKGROUND = "#0f0b1e";

// An app-level text renderer that returns a bare Text, as chat apps do to
// animate or tag streamed words.
const BARE_TEXT_RENDERERS = {
  ...mathRenderers,
  text: ({ node }: { node: MarkdownNode }) => <Text>{node.content}</Text>,
} satisfies CustomRenderers;

const tightListItemsWithMath = (node: MarkdownNode): number => {
  let count = 0;
  const pending: MarkdownNode[] = [node];
  while (pending.length > 0) {
    const current = pending.pop()!;
    if (
      current.type === "list_item" &&
      current.children?.some((child) => child.type === "math_inline")
    ) {
      count += 1;
    }
    if (current.children) pending.push(...current.children);
  }
  return count;
};

export default function MathListTextScreen() {
  const insets = useSafeAreaInsets();
  const [tightItems, setTightItems] = useState<number | null>(null);
  const onParseComplete = useCallback(({ ast }: { ast: MarkdownNode }) => {
    setTightItems(tightListItemsWithMath(ast));
  }, []);
  const label = `math-list-text:tight-math-items=${tightItems ?? "pending"};`;

  return (
    <ScrollView
      testID="e2e-math-list-text-screen"
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
    >
      <View
        testID="math-list-text-probe"
        accessible
        accessibilityLabel={label}
        style={styles.resultsProbe}
      />
      <Text style={styles.caption}>Custom text renderer</Text>
      <Markdown
        theme={darkMarkdownTheme}
        renderers={BARE_TEXT_RENDERERS}
        onParseComplete={onParseComplete}
      >
        {ISSUE_MARKDOWN}
      </Markdown>
      <Text style={styles.caption}>Default renderers</Text>
      <Markdown theme={darkMarkdownTheme} renderers={mathRenderers}>
        {ISSUE_MARKDOWN}
      </Markdown>
      <Text style={styles.caption}>Edge cases</Text>
      <Markdown theme={darkMarkdownTheme} renderers={mathRenderers}>
        {EDGE_MARKDOWN}
      </Markdown>
      <Text style={styles.caption}>styles.paragraph color with math</Text>
      <Markdown
        theme={darkMarkdownTheme}
        renderers={mathRenderers}
        styles={STYLED}
      >
        {"Paragraphe jaune avec $x^2$ et **gras**.\n\nSans math, aussi jaune."}
      </Markdown>
      <Text style={styles.token}>{label}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BACKGROUND },
  content: { paddingHorizontal: 16, paddingBottom: 48, gap: 8 },
  resultsProbe: { height: 1 },
  caption: { color: "#a78bfa", fontSize: 12, fontFamily: "Menlo" },
  token: { color: "#94a3b8", fontFamily: "Menlo", fontSize: 12 },
});
