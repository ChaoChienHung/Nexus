import { describe, expect, it } from 'vitest';
import type { IndexedDocument, OntologyConcept } from '../server/types';
import { renderAnswerMarkdown, renderDocumentMarkdown } from './documentMarkdown';

const doc = {
  id: 'doc.target',
  title: 'Target <T>',
  summary: 'Short $x$',
  body: 'Body',
  sections: [{ heading: 'Part One', slug: 'part-one', content: 'See ![a](./a.svg) and ![[doc.target]]' }],
} as unknown as IndexedDocument;

const render = (body: string) =>
  renderDocumentMarkdown(body, 'doc.current', {
    lang: 'en',
    conceptsMap: new Map<string, OntologyConcept>(),
    docsMap: new Map([['doc.target', doc]]),
    labels: { transclusionMissing: 'Missing', transclusionSource: 'From' },
  });

describe('renderDocumentMarkdown', () => {
  it('reads bundle files through the asset route', () => {
    expect(render('![Overview](./overview.svg)')).toContain('src="/api/assets/doc.current/overview.svg"');
    expect(render('![Demo](./demo.html)')).toContain('data-mdv-src="/api/assets/doc.current/demo.html"');
    expect(render('![Demo](./demo.html)')).not.toContain('<iframe');
  });

  it('opens raw files in their own tab', () => {
    expect(render('[paper](raw/a b/論文.pdf#page=2)')).not.toContain('href');
    expect(render('[paper](<raw/a b/論文.pdf#page=2>)')).toContain(
      'href="/api/raw/a%20b/%E8%AB%96%E6%96%87.pdf#page=2" class="raw-provenance-link" target="_blank"',
    );
  });

  it('links notes and marks headings', () => {
    expect(render('[[doc.target#Part One]]')).toContain('data-doc-id="doc.target" data-section="Part One">Target &lt;T&gt; § Part One</a>');
    expect(render('[[doc.gone]]')).toContain('data-doc-id="doc.gone">doc.gone</a>');
    expect(render('## A `b` C')).toContain('data-section-slug="a-b-c" data-section-title="A b C"');
    expect(render('[[not an id]]')).toContain('[[not an id]]');
  });

  it('embeds a section once and stops at the next level', () => {
    const html = render('![[doc.target#part-one]]');
    expect(html).toContain('transclusion-card');
    expect(html).toContain('src="/api/assets/doc.target/a.svg"');
    expect(html.split('transclusion-card')).toHaveLength(3);
    expect(render('![[doc.target#Nope]]')).toContain('Missing: Target &lt;T&gt; § Nope');
  });

  it('keeps norms in tables', () => {
    expect(render('| a |\n| - |\n| $\\|w\\|$ |')).toContain('∥');
  });
});

it('never runs HTML from an AI answer or loads its pictures unasked', () => {
  const html = renderAnswerMarkdown('<img src=x onerror=alert(1)> ![p](https://example.com/p.png?q=secret)');
  expect(html).not.toContain('<img');
  expect(html).toContain('mdv-remote');
});
