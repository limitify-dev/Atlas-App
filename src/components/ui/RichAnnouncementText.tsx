import React from 'react';
import { Text, View, Linking, TextStyle } from 'react-native';

/**
 * Renders the limited HTML the web admin's announcement rich text editor can
 * produce: <p>, <br>, <b>/<strong>, <i>/<em>, <u>, <ul>/<ol>/<li>, <a href>.
 * The API already strips anything outside that set (sanitize-html
 * allowlist), so this only needs to understand our own vocabulary — not
 * arbitrary third-party HTML.
 */

type Node =
  | { type: 'element'; tag: string; attrs: Record<string, string>; children: Node[] }
  | { type: 'text'; text: string };

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  apos: "'",
  nbsp: ' ',
};

function decodeEntities(s: string): string {
  return s.replace(/&(#?\w+);/g, (m, code) => ENTITIES[code] ?? m);
}

const VOID_TAGS = new Set(['br']);
const TAG_RE = /<(\/?)([a-zA-Z]+)([^>]*)>/g;
const ATTR_RE = /([a-zA-Z-]+)\s*=\s*"([^"]*)"/g;

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  let m: RegExpExecArray | null;
  ATTR_RE.lastIndex = 0;
  while ((m = ATTR_RE.exec(raw))) attrs[m[1]] = decodeEntities(m[2]);
  return attrs;
}

function parseHtml(html: string): Node[] {
  const root: Node = { type: 'element', tag: 'root', attrs: {}, children: [] };
  const stack: Node[] = [root];
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  TAG_RE.lastIndex = 0;

  const pushText = (raw: string) => {
    if (!raw) return;
    const text = decodeEntities(raw);
    if (text.length === 0) return;
    const top = stack[stack.length - 1] as Extract<Node, { type: 'element' }>;
    top.children.push({ type: 'text', text });
  };

  while ((m = TAG_RE.exec(html))) {
    pushText(html.slice(lastIndex, m.index));
    lastIndex = TAG_RE.lastIndex;
    const [, closing, tag, attrRaw] = m;
    const tagLower = tag.toLowerCase();

    if (closing) {
      // Pop back to the matching open tag if present, ignoring stray closes.
      for (let i = stack.length - 1; i > 0; i--) {
        const el = stack[i] as Extract<Node, { type: 'element' }>;
        if (el.tag === tagLower) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const node: Node = { type: 'element', tag: tagLower, attrs: parseAttrs(attrRaw), children: [] };
    const top = stack[stack.length - 1] as Extract<Node, { type: 'element' }>;
    top.children.push(node);
    if (!VOID_TAGS.has(tagLower)) stack.push(node);
  }
  pushText(html.slice(lastIndex));

  return root.children;
}

function InlineNodes({
  nodes,
  baseStyle,
  linkColor,
}: {
  nodes: Node[];
  baseStyle: TextStyle;
  linkColor: string;
}) {
  return (
    <>
      {nodes.map((node, i) => {
        if (node.type === 'text') return <Text key={i}>{node.text}</Text>;
        const { tag, attrs, children } = node;
        if (tag === 'br') return <Text key={i}>{'\n'}</Text>;
        if (tag === 'b' || tag === 'strong')
          return (
            <Text key={i} style={{ fontWeight: '700' }}>
              <InlineNodes nodes={children} baseStyle={baseStyle} linkColor={linkColor} />
            </Text>
          );
        if (tag === 'i' || tag === 'em')
          return (
            <Text key={i} style={{ fontStyle: 'italic' }}>
              <InlineNodes nodes={children} baseStyle={baseStyle} linkColor={linkColor} />
            </Text>
          );
        if (tag === 'u')
          return (
            <Text key={i} style={{ textDecorationLine: 'underline' }}>
              <InlineNodes nodes={children} baseStyle={baseStyle} linkColor={linkColor} />
            </Text>
          );
        if (tag === 'a') {
          const href = attrs.href;
          return (
            <Text
              key={i}
              style={{ color: linkColor, textDecorationLine: 'underline' }}
              onPress={href ? () => Linking.openURL(href).catch(() => {}) : undefined}>
              <InlineNodes nodes={children} baseStyle={baseStyle} linkColor={linkColor} />
            </Text>
          );
        }
        // Unknown/block tag encountered inline — just render its children.
        return <InlineNodes key={i} nodes={children} baseStyle={baseStyle} linkColor={linkColor} />;
      })}
    </>
  );
}

// Plain-text preview for truncated card teasers (numberOfLines), where
// rendering formatted rich text doesn't make sense.
export function htmlToPlainText(html: string): string {
  return decodeEntities((html || '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export default function RichAnnouncementText({
  html,
  color,
  linkColor = '#005EC4',
  fontSize = 15,
  lineHeight = 26,
  fontFamily = 'Nunito',
}: {
  html: string;
  color: string;
  linkColor?: string;
  fontSize?: number;
  lineHeight?: number;
  fontFamily?: string;
}) {
  const nodes = React.useMemo(() => parseHtml(html || ''), [html]);
  const baseStyle: TextStyle = { color, fontSize, lineHeight, fontFamily };

  // No block-level tags at all (legacy plain-text announcements predating
  // the rich editor) — render as one plain paragraph.
  const hasBlockTags = nodes.some(
    (n) => n.type === 'element' && ['p', 'ul', 'ol'].includes(n.tag),
  );
  if (!hasBlockTags) {
    return (
      <Text style={baseStyle}>
        <InlineNodes nodes={nodes} baseStyle={baseStyle} linkColor={linkColor} />
      </Text>
    );
  }

  return (
    <View>
      {nodes.map((node, i) => {
        if (node.type === 'text') {
          if (!node.text.trim()) return null;
          return (
            <Text key={i} style={[baseStyle, { marginBottom: 8 }]}>
              {node.text}
            </Text>
          );
        }
        const { tag, children } = node;
        if (tag === 'p') {
          return (
            <Text key={i} style={[baseStyle, { marginBottom: 8 }]}>
              <InlineNodes nodes={children} baseStyle={baseStyle} linkColor={linkColor} />
            </Text>
          );
        }
        if (tag === 'ul' || tag === 'ol') {
          let n = 0;
          return (
            <View key={i} style={{ marginBottom: 8 }}>
              {children
                .filter((c): c is Extract<Node, { type: 'element' }> => c.type === 'element' && c.tag === 'li')
                .map((li, liIndex) => {
                  n += 1;
                  return (
                    <View key={liIndex} style={{ flexDirection: 'row', marginTop: 2 }}>
                      <Text style={[baseStyle, { width: 20 }]}>{tag === 'ol' ? `${n}.` : '•'}</Text>
                      <Text style={[baseStyle, { flex: 1 }]}>
                        <InlineNodes nodes={li.children} baseStyle={baseStyle} linkColor={linkColor} />
                      </Text>
                    </View>
                  );
                })}
            </View>
          );
        }
        return null;
      })}
    </View>
  );
}
