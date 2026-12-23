import fs from 'node:fs';
import path from 'node:path';
import {
  extractDocumentSections,
  extractRawSourceRefs,
  extractWikiLinks,
  parseDocumentMarkdown,
} from './markdown';
import { rankRelatedDocumentsForConcepts } from './ranking';
import { pruneRedundantGraphEdges } from './graphPruning';
import type {
  CommentsFile,
  DocReviewStatus,
  DocStatus,
  GraphEdge,
  GraphNode,
  IndexedDocument,
  NexusIndex,
  OntologyConcept,
  RawFileEntry,
  SentenceComment,
  TagDefinition,
} from './types';

export interface IndexerOptions {
  includeDrafts?: boolean;
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as T;
}

function normalizeDate(val: unknown): string | undefined {
  if (!val) return undefined;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val);
}

function normalizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((v) => String(v).trim()).filter(Boolean);
}

export function buildNexusIndex(
  knowledgeDir: string,
  options: IndexerOptions = {},
): NexusIndex {
  const includeDrafts = options.includeDrafts ?? true;
  const warnings: string[] = [];

  const conceptsPath = path.join(knowledgeDir, 'data', 'ontology', 'concepts.json');
  const wikiRoot = path.join(knowledgeDir, 'wiki');

  const conceptsFile = readJsonSafe<{ concepts?: OntologyConcept[] }>(conceptsPath, { concepts: [] });

  const concepts = conceptsFile.concepts ?? [];

  const conceptMap = new Map(concepts.map((c) => [c.concept_id, c]));

  const tagsPath = path.join(knowledgeDir, 'data', 'ontology', 'tags.json');
  const tagsFile = readJsonSafe<{ tags?: TagDefinition[] } | null>(tagsPath, null);
  const tags = [...(tagsFile?.tags ?? [])];
  const knownTags = new Set(tags.map((tag) => tag.id));

  const documents: IndexedDocument[] = [];
  const seenDocIds = new Set<string>();

  function walkDir(dirPath: string, relSegments: string[]): void {
    if (!fs.existsSync(dirPath)) return;
    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      const nextSegments = [...relSegments, entry.name];
      const indexMdPath = path.join(fullPath, 'index.md');

      if (fs.existsSync(indexMdPath)) {
        const rawMarkdown = fs.readFileSync(indexMdPath, 'utf-8');
        const parsed = parseDocumentMarkdown(rawMarkdown);
        const fm = parsed.frontmatter;
        const status = (fm.status ?? 'seed') as DocStatus;

        if (!includeDrafts && status === 'draft') {
          continue;
        }

        const docId = fm.id ? String(fm.id) : `doc.${entry.name.replace(/-/g, '_')}`;
        if (!fm.id) {
          warnings.push(`Document at ${nextSegments.join('/')} is missing frontmatter id; inferred ${docId}.`);
        }

        if (parsed.logicChain === null) {
          warnings.push(`Document ${docId} has a malformed logic_chain; expected a numbered list of at least 2 steps.`);
        }

        let review: DocReviewStatus = 'fresh';
        if (fm.review !== undefined && fm.review !== null && String(fm.review).trim() !== '') {
          const normalizedReview = String(fm.review).trim();
          if (normalizedReview === 'fresh' || normalizedReview === 'reviewed') {
            review = normalizedReview;
          } else {
            warnings.push(
              `Document ${docId} has unknown review status: ${normalizedReview}; defaulting to fresh.`,
            );
          }
        }
        if (fm.type !== undefined && fm.type !== 'source' && fm.type !== 'synthesis') {
          warnings.push(`Document ${docId} has unknown type: ${String(fm.type)}; leaving unclassified.`);
        }
        if (seenDocIds.has(docId)) {
          warnings.push(`Duplicate document id detected: ${docId} (${nextSegments.join('/')}).`);
        }
        seenDocIds.add(docId);

        const commentsPath = path.join(fullPath, 'comments.json');
        const commentsFile = readJsonSafe<CommentsFile | null>(commentsPath, null);
        const comments: SentenceComment[] = commentsFile?.comments ?? [];

        const fmTags = Array.from(new Set(normalizeStringArray(fm.tags)));
        if (tagsFile && fmTags.length === 0) {
          warnings.push(`Document ${docId} has no tags; choose 1-3 from data/ontology/tags.json.`);
        }
        if (fmTags.length > 3) {
          warnings.push(`Document ${docId} has ${fmTags.length} tags; the limit is 3.`);
        }
        for (const tag of fmTags) {
          if (knownTags.has(tag)) continue;
          if (tagsFile) {
            warnings.push(`Document ${docId} uses unknown tag: ${tag}`);
          } else {
            // Without a tag list, the tags in use are the list
            knownTags.add(tag);
            tags.push({ id: tag, labels: { en: tag, 'zh-Hant': tag } });
          }
        }

        const fmConcepts = normalizeStringArray(fm.concepts);
        const fmRelatedDocs = normalizeStringArray(fm.related_docs);
        const wikiLinks = extractWikiLinks(parsed.body);

        const mentionedConcepts = wikiLinks.conceptIds.filter((c) => !fmConcepts.includes(c));
        const allRelatedDocs = Array.from(new Set([...fmRelatedDocs, ...wikiLinks.docIds]))
          .filter((d) => d !== docId);

        for (const cid of [...fmConcepts, ...mentionedConcepts]) {
          if (!conceptMap.has(cid)) {
            warnings.push(`Document ${docId} references unknown concept: ${cid}`);
          }
        }

        const stat = fs.statSync(indexMdPath);
        const fallbackCreated =
          stat.birthtime && stat.birthtime.getTime() > 0
            ? stat.birthtime.toISOString().slice(0, 10)
            : stat.mtime.toISOString().slice(0, 10);
        const fallbackUpdated = stat.mtime.toISOString().slice(0, 10);

        const sections = extractDocumentSections(parsed.body);
        const rawSources = extractRawSourceRefs(parsed.body, fm);

        const doc: IndexedDocument = {
          id: docId,
          title: fm.title ? String(fm.title) : entry.name,
          summary: fm.summary ? String(fm.summary) : '',
          status,
          review,
          tags: fmTags,
          slug: entry.name,
          bundleRelPath: nextSegments.join('/'),
          frontmatter: fm,
          rawMarkdown,
          body: parsed.body,
          notesSection: parsed.notesSection,
          sections,
          logicChain: parsed.logicChain ?? [],
          rawSources,
          concepts: fmConcepts,
          mentionedConcepts,
          relatedDocs: allRelatedDocs,
          backlinks: [],
          comments,
          created: normalizeDate(fm.created) ?? fallbackCreated,
          updated: normalizeDate(fm.updated) ?? fallbackUpdated,
        };

        documents.push(doc);
      } else {
        walkDir(fullPath, nextSegments);
      }
    }
  }

  walkDir(wikiRoot, []);

  // Compute backlinks
  const docMap = new Map(documents.map((d) => [d.id, d]));
  for (const doc of documents) {
    for (const targetDocId of doc.relatedDocs) {
      const target = docMap.get(targetDocId);
      if (target && !target.backlinks.includes(doc.id)) {
        target.backlinks.push(doc.id);
      } else if (!target) {
        warnings.push(`Document ${doc.id} links to unknown document: ${targetDocId}`);
      }
    }
  }

  // Build Knowledge Graph
  const graphNodes: GraphNode[] = [];
  const graphEdges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();

  function addEdge(source: string, target: string, type: GraphEdge['type']) {
    const key = `${source}|${type}|${target}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    graphEdges.push({ id: key, source, target, type });
  }

  for (const c of concepts) {
    graphNodes.push({
      id: c.concept_id,
      type: 'concept',
      label: c.labels['zh-Hant'] || c.labels.en,
      sublabel: c.labels.en,
      kind: c.kind ?? 'concept',
    });
  }

  for (const c of concepts) {
    for (const rel of c.relations ?? []) {
      if (conceptMap.has(rel.target)) {
        addEdge(c.concept_id, rel.target, rel.type);
      } else {
        warnings.push(`Concept ${c.concept_id} has relation to unknown target: ${rel.target}`);
      }
    }
  }

  for (const d of documents) {
    graphNodes.push({
      id: d.id,
      type: 'document',
      label: d.title,
      sublabel: d.tags.join(', '),
      status: d.status,
      documentType: d.frontmatter.type === 'source' || d.frontmatter.type === 'synthesis'
        ? d.frontmatter.type : undefined,
    });

    for (const cid of d.concepts) {
      if (conceptMap.has(cid)) addEdge(d.id, cid, 'explains');
    }
    for (const cid of d.mentionedConcepts) {
      if (conceptMap.has(cid)) addEdge(d.id, cid, 'mentions');
    }
    for (const targetDocId of d.relatedDocs) {
      if (docMap.has(targetDocId)) addEdge(d.id, targetDocId, 'links_to');
    }
  }

  const conceptTopDocsAll = rankRelatedDocumentsForConcepts(
    concepts,
    documents,
    Math.max(3, documents.length),
  );
  const conceptTopDocs: NexusIndex['conceptTopDocs'] = {};
  for (const [cid, list] of Object.entries(conceptTopDocsAll)) {
    conceptTopDocs[cid] = list.slice(0, 3);
  }
  const prunedGraphEdges = pruneRedundantGraphEdges(
    graphEdges,
    concepts,
    documents,
    conceptTopDocsAll,
  );

  // Scan optional raw/ dropzone and map provenance back to compiled wiki documents
  const rawRoot = path.join(knowledgeDir, 'raw');
  const rawRefMap = new Map<string, Array<{ docId: string; title: string }>>();
  for (const d of documents) {
    for (const ref of d.rawSources) {
      const normalized = ref.replace(/\\/g, '/');
      if (!rawRefMap.has(normalized)) rawRefMap.set(normalized, []);
      rawRefMap.get(normalized)!.push({ docId: d.id, title: d.title });
    }
  }

  const rawFiles: RawFileEntry[] = [];
  function walkRaw(dirPath: string, relPrefix: string) {
    if (!fs.existsSync(dirPath)) return;
    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
      .filter((e) => !e.name.startsWith('.'))
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walkRaw(fullPath, relPath);
      } else if (entry.isFile()) {
        const stat = fs.statSync(fullPath);
        const referencedBy = rawRefMap.get(relPath) ?? [];
        rawFiles.push({
          relPath,
          name: entry.name,
          ext: path.extname(entry.name).toLowerCase(),
          size: stat.size,
          modified: stat.mtime.toISOString().slice(0, 10),
          referencedBy,
          status: referencedBy.length > 0 ? 'compiled' : 'pending',
        });
      }
    }
  }
  walkRaw(rawRoot, '');

  return {
    generatedAt: new Date().toISOString(),
    tags,
    documents,
    concepts,
    conceptTopDocs,
    rawFiles,
    graph: {
      nodes: graphNodes,
      edges: prunedGraphEdges,
    },
    warnings,
  };
}
