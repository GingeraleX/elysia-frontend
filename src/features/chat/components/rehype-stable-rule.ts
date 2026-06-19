import type { Element, ElementContent, Root } from "hast";
import { SKIP, visit } from "unist-util-visit";

/**
 * Keep a streamed horizontal rule from vanishing.
 *
 * The model separates sections with a line of dashes, but rarely with the blank
 * lines CommonMark wants: it writes `---Title` glued to the previous line by a
 * single newline, or keeps typing on the rule's own line (`---Revenue…`). Either
 * way the dashes are not a thematic break — CommonMark folds them into the
 * paragraph (or the last bullet of a list) as literal text, or flashes an <hr>
 * and then removes it from the DOM mid-stream. The reader sees a separator
 * appear and disappear, or never appear at all.
 *
 * A *line* that begins with three or more dashes is that rule with its trailing
 * content glued on. Dashes carry no inline meaning (unlike `*`/`_`, which open
 * emphasis), so the run is unambiguously a rule: cut the block at every such
 * line, emit an <hr>, and keep the surrounding text as the paragraphs it was
 * meant to be. A rule folded into a list lifts out of the list, so it separates
 * the list from what follows rather than hiding inside a bullet. Code and tables
 * are already their own nodes by this point, so they are never touched.
 */

/** A line-leading run of three or more dashes, plus whatever follows it. */
const RULE_LINE = /^(-{3,})(.*)$/;
const LIST_TAGS = new Set(["ul", "ol"]);

type Item =
  | { kind: "text"; value: string }
  | { kind: "inline"; node: ElementContent }
  | { kind: "rule" };

const paragraph = (children: ElementContent[]): Element => ({
  type: "element",
  tagName: "p",
  properties: {},
  children,
});

const horizontalRule = (): Element => ({
  type: "element",
  tagName: "hr",
  properties: {},
  children: [],
});

/** Cut one text node into runs of prose separated by rule markers. */
function splitTextAtRules(value: string): Item[] {
  const items: Item[] = [];
  let buf = "";
  const flush = () => {
    const text = buf.replace(/^\n+/, "");
    if (text !== "") items.push({ kind: "text", value: text });
    buf = "";
  };

  const lines = value.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const match = RULE_LINE.exec(line);
    if (match) {
      flush();
      items.push({ kind: "rule" });
      buf = (match[2] ?? "").replace(/^[ \t]+/, "");
    } else {
      if (i > 0) buf += "\n";
      buf += line;
    }
  }
  flush();
  return items;
}

/** Flatten a block's inline children into items, splitting text at rule lines. */
function toItems(children: ElementContent[]): { items: Item[]; hasRule: boolean } {
  const items: Item[] = [];
  let hasRule = false;
  for (const child of children) {
    if (child.type === "text") {
      for (const item of splitTextAtRules(child.value)) {
        if (item.kind === "rule") hasRule = true;
        items.push(item);
      }
    } else {
      items.push({ kind: "inline", node: child });
    }
  }
  return { items, hasRule };
}

/**
 * Split items into the prose before the first rule (`head`, kept in the original
 * block) and the blocks after it (`tail`: an <hr> then prose, per rule).
 */
function partition(items: Item[]): { head: ElementContent[]; tail: Element[] } {
  const head: ElementContent[] = [];
  const tail: Element[] = [];
  let current: ElementContent[] = head;
  let afterRule = false;

  const closeProse = () => {
    if (current.length > 0) tail.push(paragraph(current));
    current = [];
  };

  for (const item of items) {
    if (item.kind === "rule") {
      if (afterRule) closeProse();
      afterRule = true;
      tail.push(horizontalRule());
      current = [];
    } else {
      current.push(item.kind === "text" ? { type: "text", value: item.value } : item.node);
    }
  }
  if (afterRule) closeProse();

  return { head, tail };
}

/** A paragraph with a folded rule becomes the paragraphs and rules it meant. */
function splitParagraph(node: Element): Element[] | null {
  const { items, hasRule } = toItems(node.children);
  if (!hasRule) return null;
  const { head, tail } = partition(items);
  return head.length > 0 ? [paragraph(head), ...tail] : tail;
}

/**
 * A list with a folded rule splits at the bullet that carries it: the bullets up
 * to the rule stay a list, the rule and its prose follow it, and any later
 * bullets start a fresh list — so reading order is preserved. Only tight lists
 * fold a rule into a bullet's own text; a loose list wraps each bullet in a <p>
 * that splitParagraph handles.
 */
function splitList(node: Element): Element[] | null {
  const out: Element[] = [];
  let bucket: Element[] = [];
  let hasRule = false;

  const flushList = () => {
    if (bucket.length > 0) {
      out.push({
        type: "element",
        tagName: node.tagName,
        properties: { ...node.properties },
        children: bucket,
      });
      bucket = [];
    }
  };

  for (const child of node.children) {
    if (child.type !== "element" || child.tagName !== "li") continue;
    const { items, hasRule: itemHasRule } = toItems(child.children);
    if (!itemHasRule) {
      bucket.push(child);
      continue;
    }
    hasRule = true;
    const { head, tail } = partition(items);
    if (head.length > 0) bucket.push({ ...child, children: head });
    flushList();
    out.push(...tail);
  }
  flushList();

  return hasRule ? out : null;
}

export function rehypeStableRule() {
  return (tree: Root) => {
    visit(tree, "element", (node, index, parent) => {
      if (index === undefined || !parent) return;

      const blocks =
        node.tagName === "p"
          ? splitParagraph(node)
          : LIST_TAGS.has(node.tagName)
            ? splitList(node)
            : null;
      if (!blocks) return;

      parent.children.splice(index, 1, ...blocks);
      // Skip the inserted blocks so their prose is not re-split, and resume at
      // the next original sibling.
      return [SKIP, index + blocks.length];
    });
  };
}