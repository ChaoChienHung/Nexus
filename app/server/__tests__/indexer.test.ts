import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildNexusIndex } from '../indexer';

const REPO_KNOWLEDGE_DIR = path.resolve(__dirname, '../../../knowledge');

describe('Nexus recursive indexer', () => {
  it('indexes the repository knowledge base with depth-agnostic bundles and graph edges', () => {
    const idx = buildNexusIndex(REPO_KNOWLEDGE_DIR, { includeDrafts: true });

    expect(idx.documents.length).toBeGreaterThanOrEqual(2);
    expect(idx.concepts.length).toBeGreaterThanOrEqual(5);
    expect(idx.warnings).toEqual([]);

    const welcome = idx.documents.find((d) => d.id === 'doc.welcome_to_nexus');
    expect(welcome).toBeDefined();
    expect(welcome?.tags).toEqual(['getting-started']);
    expect(welcome?.comments.length).toBe(1);
    expect(welcome?.backlinks).toContain('doc.linking_and_graph_demo');

    // Graph contains Concepts + Documents only
    expect(idx.graph.nodes.every((n) => n.type === 'concept' || n.type === 'document')).toBe(true);
    const edgeTypes = new Set(idx.graph.edges.map((e) => e.type));
    expect(edgeTypes.has('explains')).toBe(true);
    expect(edgeTypes.has('mentions')).toBe(true);
    expect(edgeTypes.has('links_to')).toBe(true);
    expect(edgeTypes.has('is_a')).toBe(true);
  });

  it('excludes draft documents when includeDrafts is false', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-test-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'data', 'ontology'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'data', 'ontology', 'concepts.json'), '{"version":1,"concepts":[]}');

      const draftDir = path.join(tmpDir, 'wiki', 'Private', 'secret-draft');
      fs.mkdirSync(draftDir, { recursive: true });
      fs.writeFileSync(
        path.join(draftDir, 'index.md'),
        '---\nid: doc.secret_draft\ntitle: Secret\nstatus: draft\n---\n\n# Secret\n',
      );

      const pubIdx = buildNexusIndex(tmpDir, { includeDrafts: false });
      expect(pubIdx.documents).toHaveLength(0);
      expect(pubIdx.graph.nodes).toHaveLength(0);

      const devIdx = buildNexusIndex(tmpDir, { includeDrafts: true });
      expect(devIdx.documents).toHaveLength(1);
      expect(devIdx.documents[0].review).toBe('fresh');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('checks note tags against the tag list of the vault', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-tags-test-'));
    const write = (slug: string, tags: string) => {
      const dir = path.join(tmpDir, 'wiki', slug);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'index.md'), `---\nid: doc.${slug}\n${tags}---\n`);
    };
    try {
      write('ok', 'tags:\n  - a\n  - b\n');
      write('none', '');
      write('many', 'tags: [a, b, c, d]\n');

      // Without a list, the tags in use become the list and nothing is reported
      const free = buildNexusIndex(tmpDir);
      expect(free.tags.map((t) => t.id).sort()).toEqual(['a', 'b', 'c', 'd']);
      expect(free.warnings).toEqual(['Document doc.many has 4 tags; the limit is 3.']);

      fs.mkdirSync(path.join(tmpDir, 'data', 'ontology'), { recursive: true });
      const list = ['a', 'b', 'c'].map((id) => ({ id, labels: { en: id, 'zh-Hant': id } }));
      fs.writeFileSync(path.join(tmpDir, 'data', 'ontology', 'tags.json'), JSON.stringify({ tags: list }));
      const checked = buildNexusIndex(tmpDir);
      expect(checked.documents.find((d) => d.id === 'doc.ok')?.tags).toEqual(['a', 'b']);
      expect(checked.warnings.sort()).toEqual([
        'Document doc.many has 4 tags; the limit is 3.',
        'Document doc.many uses unknown tag: d',
        'Document doc.none has no tags; choose 1-3 from data/ontology/tags.json.',
      ]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('parses review status (fresh | reviewed) and warns on unknown values', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-review-test-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'data', 'ontology'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'data', 'ontology', 'concepts.json'), '{"version":1,"concepts":[]}');

      const reviewedDir = path.join(tmpDir, 'wiki', 'Notes', 'reviewed-note');
      fs.mkdirSync(reviewedDir, { recursive: true });
      fs.writeFileSync(
        path.join(reviewedDir, 'index.md'),
        '---\nid: doc.reviewed_note\ntitle: Reviewed\nstatus: evergreen\nreview: reviewed\n---\n\n# Reviewed\n',
      );

      const badDir = path.join(tmpDir, 'wiki', 'Notes', 'bad-review-note');
      fs.mkdirSync(badDir, { recursive: true });
      fs.writeFileSync(
        path.join(badDir, 'index.md'),
        '---\nid: doc.bad_review\ntitle: Bad\nreview: stale\n---\n\n# Bad\n',
      );

      const idx = buildNexusIndex(tmpDir, { includeDrafts: true });
      const reviewed = idx.documents.find((d) => d.id === 'doc.reviewed_note');
      const bad = idx.documents.find((d) => d.id === 'doc.bad_review');
      expect(reviewed?.review).toBe('reviewed');
      expect(bad?.review).toBe('fresh');
      expect(idx.warnings.some((w) => w.includes('unknown review status'))).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
