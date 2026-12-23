import { afterEach, describe, expect, it, vi } from 'vitest';
import { askNexusVault } from '../ask';
import { extractLocalSubgraph, serializeLocalGraphForPrompt } from '../localGraph';
import type { NexusIndex, OntologyConcept } from '../types';

function makeFixtureIndex(): NexusIndex {
  const concepts: OntologyConcept[] = [
    {
      concept_id: 'concept.world_model',
      kind: 'architecture',
      labels: { en: 'World Model', 'zh-Hant': '世界模型' },
      contexts: { en: 'Learned environment dynamics model.', 'zh-Hant': '學習環境動態轉移的模型。' },
      relations: [{ type: 'solves', target: 'concept.offline_rl' }],
    },
    {
      concept_id: 'concept.offline_rl',
      kind: 'method',
      labels: { en: 'Offline RL', 'zh-Hant': '離線強化學習' },
      contexts: { en: 'Policy learning from fixed logs.', 'zh-Hant': '從固定日誌學習策略。' },
      relations: [{ type: 'contrasts_with', target: 'concept.bandit' }],
    },
    {
      concept_id: 'concept.bandit',
      kind: 'method',
      labels: { en: 'Contextual Bandit', 'zh-Hant': '情境老虎機' },
      contexts: { en: 'Single-step decision formulation.', 'zh-Hant': '單步決策建模方式。' },
      relations: [],
    },
    {
      concept_id: 'concept.unrelated',
      kind: 'concept',
      labels: { en: 'Unrelated Concept', 'zh-Hant': '無關概念' },
      contexts: { en: 'Should not appear in doc A subgraph.', 'zh-Hant': '不應出現在局部圖譜。' },
      relations: [],
    },
  ];

  return {
    generatedAt: '2026-11-29T00:00:00.000Z',
    tree: [],
    concepts,
    conceptTopDocs: {},
    rawFiles: [],
    warnings: [],
    documents: [
      {
        id: 'doc.center',
        title: 'Physics-Informed RTB World Models',
        summary: 'Applies physics-informed world models to real-time bidding.',
        status: 'seed',
        review: 'fresh',
        categoryPath: ['AI'],
        slug: 'physics-informed-rtb',
        bundleRelPath: 'AI/physics-informed-rtb/index.md',
        frontmatter: { id: 'doc.center', title: 'Physics-Informed RTB World Models' },
        rawMarkdown: '',
        body: 'World models help solve offline RL challenges in real-time bidding.',
        notesSection: '',
        logicChains: [],
        sections: [
          {
            heading: 'Core Idea',
            slug: 'core-idea',
            level: 2,
            content: 'World models help solve offline RL challenges in real-time bidding.',
          },
        ],
        rawSources: [],
        concepts: ['concept.world_model', 'concept.offline_rl'],
        mentionedConcepts: ['concept.bandit'],
        relatedDocs: ['doc.neighbor_out'],
        backlinks: ['doc.neighbor_in'],
        comments: [],
      },
      {
        id: 'doc.neighbor_out',
        title: 'Offline RL Foundations',
        summary: 'Background on conservative Q-learning and batch RL.',
        status: 'evergreen',
        review: 'reviewed',
        categoryPath: ['AI'],
        slug: 'offline-rl-foundations',
        bundleRelPath: 'AI/offline-rl-foundations/index.md',
        frontmatter: { id: 'doc.neighbor_out', title: 'Offline RL Foundations' },
        rawMarkdown: '',
        body: 'Conservative value estimation avoids out-of-distribution action errors.',
        notesSection: '',
        logicChains: [],
        sections: [],
        rawSources: [],
        concepts: ['concept.offline_rl', 'concept.unrelated'],
        mentionedConcepts: [],
        relatedDocs: [],
        backlinks: ['doc.center'],
        comments: [],
      },
      {
        id: 'doc.neighbor_in',
        title: 'RTB Survey',
        summary: 'Survey of real-time bidding methods.',
        status: 'seed',
        review: 'fresh',
        categoryPath: ['AI'],
        slug: 'rtb-survey',
        bundleRelPath: 'AI/rtb-survey/index.md',
        frontmatter: { id: 'doc.neighbor_in', title: 'RTB Survey' },
        rawMarkdown: '',
        body: 'Surveys modern bidding architectures.',
        notesSection: '',
        logicChains: [],
        sections: [],
        rawSources: [],
        concepts: ['concept.unrelated'],
        mentionedConcepts: [],
        relatedDocs: ['doc.center'],
        backlinks: [],
        comments: [],
      },
    ],
    graph: {
      nodes: [
        { id: 'doc.center', type: 'document', label: 'Physics-Informed RTB World Models' },
        { id: 'doc.neighbor_out', type: 'document', label: 'Offline RL Foundations' },
        { id: 'doc.neighbor_in', type: 'document', label: 'RTB Survey' },
        { id: 'concept.world_model', type: 'concept', label: '世界模型', kind: 'architecture' },
        { id: 'concept.offline_rl', type: 'concept', label: '離線強化學習', kind: 'method' },
        { id: 'concept.bandit', type: 'concept', label: '情境老虎機', kind: 'method' },
        { id: 'concept.unrelated', type: 'concept', label: '無關概念', kind: 'concept' },
      ],
      edges: [
        {
          id: 'doc.center|explains|concept.world_model',
          source: 'doc.center',
          target: 'concept.world_model',
          type: 'explains',
          redundant: true,
        },
        {
          id: 'doc.center|explains|concept.offline_rl',
          source: 'doc.center',
          target: 'concept.offline_rl',
          type: 'explains',
        },
        {
          id: 'doc.center|mentions|concept.bandit',
          source: 'doc.center',
          target: 'concept.bandit',
          type: 'mentions',
        },
        {
          id: 'doc.center|links_to|doc.neighbor_out',
          source: 'doc.center',
          target: 'doc.neighbor_out',
          type: 'links_to',
        },
        {
          id: 'doc.neighbor_in|links_to|doc.center',
          source: 'doc.neighbor_in',
          target: 'doc.center',
          type: 'links_to',
        },
        {
          id: 'concept.world_model|solves|concept.offline_rl',
          source: 'concept.world_model',
          target: 'concept.offline_rl',
          type: 'solves',
        },
        {
          id: 'concept.offline_rl|contrasts_with|concept.bandit',
          source: 'concept.offline_rl',
          target: 'concept.bandit',
          type: 'contrasts_with',
        },
        // Neighbor doc -> concept edge should be excluded from center's local subgraph
        {
          id: 'doc.neighbor_out|explains|concept.offline_rl',
          source: 'doc.neighbor_out',
          target: 'concept.offline_rl',
          type: 'explains',
        },
        {
          id: 'doc.neighbor_out|explains|concept.unrelated',
          source: 'doc.neighbor_out',
          target: 'concept.unrelated',
          type: 'explains',
        },
      ],
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('extractLocalSubgraph', () => {
  it('extracts core concepts (even if redundant), neighbor docs, and ontology edges while hiding mentions by default', () => {
    const index = makeFixtureIndex();
    const sub = extractLocalSubgraph(index.graph.nodes, index.graph.edges, 'doc.center');

    expect(sub.coreConceptIds).toEqual(['concept.world_model', 'concept.offline_rl']);
    expect(sub.mentionedConceptIds).toEqual([]);
    expect(sub.totalMentionedCount).toBe(1);
    expect(sub.linkedDocIds).toEqual(['doc.neighbor_out']);
    expect(sub.backlinkDocIds).toEqual(['doc.neighbor_in']);

    const nodeIds = new Set(sub.nodes.map((n) => n.id));
    expect(nodeIds).toEqual(
      new Set([
        'doc.center',
        'doc.neighbor_out',
        'doc.neighbor_in',
        'concept.world_model',
        'concept.offline_rl',
      ]),
    );
    expect(nodeIds.has('concept.bandit')).toBe(false);
    expect(nodeIds.has('concept.unrelated')).toBe(false);

    // Excludes neighborDoc -> concept edges
    expect(sub.edges.some((e) => e.source === 'doc.neighbor_out' && e.type === 'explains')).toBe(
      false,
    );
    expect(
      sub.edges.some(
        (e) =>
          e.source === 'concept.world_model' &&
          e.target === 'concept.offline_rl' &&
          e.type === 'solves',
      ),
    ).toBe(true);
  });

  it('includes mentioned concepts and their concept-to-concept edges when includeMentions is true', () => {
    const index = makeFixtureIndex();
    const sub = extractLocalSubgraph(index.graph.nodes, index.graph.edges, 'doc.center', {
      includeMentions: true,
    });

    expect(sub.mentionedConceptIds).toEqual(['concept.bandit']);
    expect(sub.nodes.some((n) => n.id === 'concept.bandit')).toBe(true);
    expect(
      sub.edges.some(
        (e) =>
          e.source === 'concept.offline_rl' &&
          e.target === 'concept.bandit' &&
          e.type === 'contrasts_with',
      ),
    ).toBe(true);
  });

  it('returns empty result for unknown docId', () => {
    const index = makeFixtureIndex();
    const sub = extractLocalSubgraph(index.graph.nodes, index.graph.edges, 'doc.missing');
    expect(sub.nodes).toEqual([]);
    expect(sub.edges).toEqual([]);
    expect(sub.totalMentionedCount).toBe(0);
  });
});

describe('serializeLocalGraphForPrompt', () => {
  it('formats bilingual Markdown sections and enforces caps', () => {
    const index = makeFixtureIndex();
    const zh = serializeLocalGraphForPrompt(index, 'doc.center', { lang: 'zh-Hant' });
    expect(zh.text).toContain('### Local Knowledge Graph');
    expect(zh.text).toContain('#### Center & Connected Notes');
    expect(zh.text).toContain('#### Local Concepts');
    expect(zh.text).toContain('#### Semantic Relations');
    expect(zh.text).toContain('世界模型 --[solves]--> 離線強化學習');
    expect(zh.text).toContain('[Links To] Offline RL Foundations');
    expect(zh.text).toContain('[Backlink] RTB Survey');
    expect(zh.nodeCount).toBe(6);

    const enCapped = serializeLocalGraphForPrompt(index, 'doc.center', {
      lang: 'en',
      maxCoreConcepts: 1,
      maxMentionedConcepts: 0,
      maxNeighborDocs: 1,
      maxRelations: 2,
    });
    expect(enCapped.text).toContain('World Model');
    expect(enCapped.text).not.toContain('Contextual Bandit');
    expect(enCapped.text).toContain('Offline RL Foundations');
    expect(enCapped.text).not.toContain('RTB Survey');
  });
});

describe('askNexusVault local graph integration', () => {
  it('omits local knowledge graph from system prompt when includeLocalGraph is false', async () => {
    const index = makeFixtureIndex();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ content: [{ type: 'text', text: 'Answer without graph' }] }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await askNexusVault(index, {
      question: 'Explain world models',
      scope: 'doc',
      docId: 'doc.center',
      includeLocalGraph: false,
      provider: 'anthropic',
      apiKey: 'test-key',
      lang: 'en',
    });

    expect(res.localGraphUsed).toBeUndefined();
    const [, options] = fetchMock.mock.calls[0];
    const body = JSON.parse(options.body as string) as { system: string };
    expect(body.system).not.toContain('### Local Knowledge Graph');
  });

  it('injects serialized local knowledge graph into system prompt when includeLocalGraph is true', async () => {
    const index = makeFixtureIndex();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Graph-grounded answer' } }],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await askNexusVault(index, {
      question: 'How do the concepts relate?',
      scope: 'doc',
      docId: 'doc.center',
      includeLocalGraph: true,
      provider: 'openai',
      apiKey: 'test-key',
      lang: 'en',
    });

    expect(res.answer).toBe('Graph-grounded answer');
    expect(res.localGraphUsed).toEqual({ nodeCount: 6, edgeCount: 7 });

    const [, options] = fetchMock.mock.calls[0];
    const body = JSON.parse(options.body as string) as {
      messages: Array<{ role: string; content: string }>;
    };
    const systemMsg = body.messages.find((m) => m.role === 'system')?.content ?? '';
    expect(systemMsg).toContain('### Local Knowledge Graph');
    expect(systemMsg).toContain('World Model --[solves]--> Offline RL');
  });

  it('includes local graph relations in offline retrieval fallback when includeLocalGraph is true', async () => {
    const index = makeFixtureIndex();
    const res = await askNexusVault(index, {
      question: 'world model',
      scope: 'doc',
      docId: 'doc.center',
      includeLocalGraph: true,
      provider: 'retrieval',
      lang: 'zh-Hant',
    });

    expect(res.providerUsed).toBe('retrieval');
    expect(res.localGraphUsed).toEqual({ nodeCount: 6, edgeCount: 7 });
    expect(res.answer).toContain('局部知識圖譜關聯');
    expect(res.answer).toContain('世界模型 --[solves]--> 離線強化學習');
  });
});
