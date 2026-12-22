import katex from 'katex';
import { Marked, type TokenizerAndRendererExtension } from 'marked';

export interface QuickNoteLinkLabels {
  /** Display name for a `concept.*` or `doc.*` id, or undefined when it is unknown. */
  labelFor: (id: string) => string | undefined;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeUrl(href: string): string | null {
  if (/^(https?:|mailto:|#)/i.test(href)) return href;
  if (href.startsWith('raw/')) {
    const [rel, hash] = href.slice(4).split('#');
    return `/api/raw/${rel}${hash ? `#${hash}` : ''}`;
  }
  return null;
}

const renderMath = (expr: string, displayMode: boolean) =>
  katex.renderToString(expr.trim(), { displayMode, throwOnError: false });

const mathBlock: TokenizerAndRendererExtension = {
  name: 'mathBlock',
  level: 'block',
  start: (src) => src.match(/^ {0,3}\$\$/m)?.index,
  tokenizer(src) {
    const match = src.match(/^ {0,3}\$\$([\s\S]+?)\$\$[ \t]*(?:\n+|$)/);
    return match ? { type: 'mathBlock', raw: match[0], text: match[1] } : undefined;
  },
  renderer: (token) => `<div class="math-block">${renderMath(token.text, true)}</div>`,
};

// A `$` followed by a space, or closed right before a digit, is a price rather than math.
const mathInline: TokenizerAndRendererExtension = {
  name: 'mathInline',
  level: 'inline',
  start: (src) => {
    const at = src.indexOf('$');
    return at === -1 ? undefined : at;
  },
  tokenizer(src) {
    const display = src.match(/^\$\$([\s\S]+?)\$\$/);
    if (display) return { type: 'mathInline', raw: display[0], text: display[1], display: true };
    const inline = src.match(/^\$(?![\s$])((?:\\.|[^\\\n$])+?)(?<!\s)\$(?!\d)/);
    return inline
      ? { type: 'mathInline', raw: inline[0], text: inline[1], display: false }
      : undefined;
  },
  renderer: (token) => renderMath(token.text, token.display),
};

function wikiLink({ labelFor }: QuickNoteLinkLabels): TokenizerAndRendererExtension {
  return {
    name: 'wikiLink',
    level: 'inline',
    start: (src) => {
      const at = src.indexOf('[[');
      return at === -1 ? undefined : at;
    },
    tokenizer(src) {
      const match = src.match(
        /^\[\[((?:concept|doc)\.[a-z0-9_]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/,
      );
      return match
        ? { type: 'wikiLink', raw: match[0], id: match[1], section: match[2]?.trim(), alias: match[3]?.trim() }
        : undefined;
    },
    renderer(token) {
      const known = labelFor(token.id);
      const base = known ?? token.id;
      const label = escapeHtml(token.alias || (token.section ? `${base} § ${token.section}` : base));
      if (known === undefined) return label;
      const kind = token.id.startsWith('concept.') ? 'concept' : 'doc';
      const section = token.section ? ` data-section="${escapeHtml(token.section)}"` : '';
      return `<a href="#" class="wiki-${kind}" data-${kind}-id="${escapeHtml(token.id)}"${section}>${label}</a>`;
    },
  };
}

/** Markdown + LaTeX to HTML. Raw HTML in a note is shown as text, never run. */
export function renderQuickNote(source: string, labels: QuickNoteLinkLabels): string {
  const parser = new Marked({
    gfm: true,
    renderer: {
      html: ({ text }) => escapeHtml(text),
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        const url = safeUrl(href);
        if (!url) return label;
        return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
      },
      image({ href, text }) {
        const url = safeUrl(href);
        return url ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(text)}">` : escapeHtml(text);
      },
    },
  });
  parser.use({ extensions: [mathBlock, mathInline, wikiLink(labels)] });
  const html = parser.parse(source, { async: false }) as string;
  return html
    .replace(/<table>/g, '<div class="md-table-wrap"><table>')
    .replace(/<\/table>/g, '</table></div>');
}

/** One line of plain text for the notes list. */
export function quickNotePreview(source: string): string {
  return source
    .replace(/```[^\n]*\n?/g, ' ')
    .replace(/\$\$[\s\S]+?\$\$|\$(?![\s$])[^\n$]+?(?<!\s)\$(?!\d)/g, '…')
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:#{1,6}|>|[-*+](?: \[[ xX]\])?|\d+\.)\s+/gm, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}
