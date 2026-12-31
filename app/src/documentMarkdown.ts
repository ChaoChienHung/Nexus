import katex from 'katex';
import { getConceptLabel, type UiLang } from './i18n';
import { esc, katexMath, renderMarkdown, type RenderOptions, type WikiLink } from './markdown-viewer/render.ts';
import { VIEWER_LABELS } from './viewerLabels';
import type { IndexedDocument, OntologyConcept } from '../server/types';

export const renderMath = katexMath(katex);

export function slugifyHeadingClient(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function encodePath(path: string): string {
  return path
    .split('/')
    .map((part) => {
      try {
        return encodeURIComponent(decodeURIComponent(part));
      } catch {
        return encodeURIComponent(part);
      }
    })
    .join('/');
}

/** `raw/paper.pdf#page=12` -> `/api/raw/paper.pdf#page=12` */
export function rawUrl(url: string): string | undefined {
  const match = url.match(/^raw\/([^#]+)(#.*)?$/);
  return match ? `/api/raw/${encodePath(match[1])}${match[2] ?? ''}` : undefined;
}

/** Files opened from a note get their own tab, so the reader stays where it is. */
export const fileLinkAttributes = (url: string): Record<string, string> =>
  url.startsWith('/api/')
    ? {
        ...(url.startsWith('/api/raw/') ? { class: 'raw-provenance-link' } : {}),
        target: '_blank',
        rel: 'noopener noreferrer',
      }
    : {};

export interface DocumentMarkdownContext {
  lang: UiLang;
  conceptsMap: Map<string, OntologyConcept>;
  docsMap: Map<string, IndexedDocument>;
  labels: { transclusionMissing: string; transclusionSource: string };
}

/** Note body to HTML, with [[concept.*]], [[doc.*#heading]], ![[doc.*#heading]], raw/ links and bundle files. */
export function renderDocumentMarkdown(body: string, docId: string, context: DocumentMarkdownContext, depth = 0): string {
  const { lang, conceptsMap, docsMap, labels } = context;

  function transclusion(targetId: string, section: string, alias: string): string {
    const target = docsMap.get(targetId);
    const heading = section
      ? target?.sections.find(
          (s) => s.heading.toLowerCase() === section.toLowerCase() || s.slug === slugifyHeadingClient(section),
        )
      : undefined;
    if (!target || (section && !heading)) {
      const name = `${target?.title ?? targetId}${section ? ` § ${section}` : ''}`;
      return `<div class="transclusion-card missing">${esc(`${labels.transclusionMissing}: ${name}`)}</div>`;
    }
    const content = heading?.content ?? (target.summary || target.body);
    const inner =
      depth < 1 ? renderDocumentMarkdown(content, target.id, context, depth + 1) : `<p>${esc(content.slice(0, 240))}</p>`;
    const label = alias || (heading ? `${target.title} § ${heading.heading}` : target.title);
    const sectionAttr = heading ? ` data-section="${esc(heading.heading)}"` : '';
    return `<div class="transclusion-card"><div class="transclusion-header"><span class="transclusion-badge">${esc(labels.transclusionSource)}</span> <a href="#" class="transclusion-link" data-doc-id="${esc(target.id)}"${sectionAttr}>${esc(label)}</a></div><div class="transclusion-body">${inner}</div></div>`;
  }

  const options: RenderOptions = {
    renderMath,
    labels: VIEWER_LABELS,
    joinQuotes: true,
    // An embedded part of another note keeps its headings plain.
    numberHeadings: depth === 0,
    keepEscapedPipesInTableMath: true,
    linkAttributes: fileLinkAttributes,
    resolveUrl: (url, kind) => {
      const isBundleFile = url.startsWith('./') || (kind === 'image' && !/^(?:[a-z][a-z0-9+.-]*:|[/\\#])/i.test(url) && !url.startsWith('raw/'));
      if (!isBundleFile) return rawUrl(url);
      const [, path, rest] = url.match(/^(?:\.\/)?([^?#]*)(.*)$/)!;
      return `/api/assets/${encodeURIComponent(docId)}/${encodePath(path)}${rest}`;
    },
    // Slugs let search results and section links scroll to a heading.
    headingAttributes: (text, level): Record<string, string> =>
      level >= 2 && level <= 4 ? { 'data-section-slug': slugifyHeadingClient(text), 'data-section-title': text } : {},
    resolveWikiLink: ({ target, section, alias, embed, raw }): WikiLink => {
      if (embed && /^doc\.[a-z0-9_]+$/.test(target)) return { label: '', trustedHtml: transclusion(target, section, alias) };
      if (/^concept\.[a-z0-9_]+$/.test(target)) {
        const concept = conceptsMap.get(target);
        const label = alias || (concept ? getConceptLabel(concept, lang) : target);
        return { label, href: '#', attributes: { class: 'wiki-concept', 'data-concept-id': target } };
      }
      if (!/^doc\.[a-z0-9_]+$/.test(target)) return { label: raw };
      const title = docsMap.get(target)?.title ?? target;
      return {
        label: alias || (section ? `${title} § ${section}` : title),
        href: '#',
        attributes: { class: 'wiki-doc', 'data-doc-id': target, ...(section ? { 'data-section': section } : {}) },
      };
    },
  };
  return renderMarkdown(body, options);
}

/** AI answers: no note links, and pictures from other sites wait for a click. */
export const renderAnswerMarkdown = (source: string): string =>
  renderMarkdown(source, { renderMath, labels: VIEWER_LABELS, allowRemoteImages: false });
