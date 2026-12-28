import { fileLinkAttributes, rawUrl, renderMath } from './documentMarkdown';
import { renderMarkdown } from './markdown-viewer/render.ts';
import { VIEWER_LABELS } from './viewerLabels';

export interface QuickNoteLinkLabels {
  /** Display name for a `concept.*` or `doc.*` id, or undefined when it is unknown. */
  labelFor: (id: string) => string | undefined;
}

/** Markdown + LaTeX to HTML. Raw HTML in a note is shown as text, never run. */
export function renderQuickNote(source: string, { labelFor }: QuickNoteLinkLabels): string {
  return renderMarkdown(source, {
    renderMath,
    labels: VIEWER_LABELS,
    joinQuotes: true,
    linkAttributes: fileLinkAttributes,
    resolveUrl: rawUrl,
    resolveWikiLink: ({ target, section, alias, raw }) => {
      const kind = target.match(/^(concept|doc)\.[a-z0-9_]+$/)?.[1];
      if (!kind) return { label: raw };
      const known = labelFor(target);
      if (known === undefined) return null;
      return {
        label: alias || (section ? `${known} § ${section}` : known),
        href: '#',
        attributes: { class: `wiki-${kind}`, [`data-${kind}-id`]: target, ...(section ? { 'data-section': section } : {}) },
      };
    },
  });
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
