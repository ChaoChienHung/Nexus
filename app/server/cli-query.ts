import path from 'node:path';
import { cleanupResolvedComments } from './annotationCleanup';
import { fileURLToPath } from 'node:url';
import { resolveKnowledgeDir } from './config';
import { buildNexusIndex } from './indexer';
import {
  findConceptPath,
  getConceptSubgraph,
  getDocumentDetail,
  getGraphOverview,
  listAnnotations,
  listDocuments,
  listTags,
  searchNexus,
  searchSections,
} from './query';

const HELP_TEXT = `Nexus Knowledge Graph Query CLI

Usage:
  npm run query -- <command> [args] [options]

Commands:
  tags                                      List the vault's domains with note counts; start here
  list [--tag <id>] [--concept <id>] [--review fresh|reviewed] [--since YYYY-MM-DD] [--limit N]
                                            List notes by filter, newest first (no query needed)
  overview                                  Compact summary of concepts, docs, tags, and counts
  search <query> [--limit N] [--type all|concept|document] [--tag <id>]
                                            Search concepts (labels/aliases/contexts) & docs (BM25)
  sections <query> [--limit N] [--tag <id>]
                                            Search Markdown sections (## / ###) via BM25
  subgraph <concept_id> [--hops N] [--no-docs]
                                            Get 1-3 hop concept neighborhood + related doc summaries
  path <from_id> <to_id> [--max-depth N] [--include-docs]
                                            Find shortest semantic path between two nodes
  doc <doc_id> [--comments] [--raw]         Read full Markdown body & metadata for a single document
  annotations [--all] [--text]              List unresolved comments.json & ## 備註 entries
  cleanup-comments [--dry-run]              Remove empty or fully resolved comment sidecars

Repeat --tag or --concept (or separate with commas) to require all of them.

Global options:
  --public                                  Exclude status: draft documents
  --vault <path>                            Override NEXUS_KNOWLEDGE_DIR for this query
  --compact                                 Output single-line JSON
  -h, --help                                Show this help message
`;

function parseArgs(argv: string[]) {
  const positionals: string[] = [];
  const flags = new Map<string, string | boolean>();

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      flags.set('help', true);
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (
        ['limit', 'type', 'hops', 'max-depth', 'vault', 'tag', 'concept', 'review', 'since'].includes(key) &&
        next !== undefined &&
        !next.startsWith('--')
      ) {
        const previous = flags.get(key);
        const repeats = (key === 'tag' || key === 'concept') && typeof previous === 'string';
        flags.set(key, repeats ? `${previous},${next}` : next);
        i += 1;
      } else {
        flags.set(key, true);
      }
    } else {
      positionals.push(arg);
    }
  }

  return { positionals, flags };
}

function listFlag(value: string | boolean | undefined, name: string): string[] {
  if (value === undefined) return [];
  if (value === true) throw new Error(`--${name} needs a value`);
  return String(value).split(',').map((v) => v.trim()).filter(Boolean);
}

function main() {
  const { positionals, flags } = parseArgs(process.argv.slice(2));
  const command = positionals[0];

  if (!command || flags.get('help')) {
    console.log(HELP_TEXT);
    process.exit(0);
  }

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const appDir = path.resolve(__dirname, '..');
  const vaultOverride = flags.get('vault');
  const knowledgeDir =
    typeof vaultOverride === 'string'
      ? path.resolve(vaultOverride)
      : resolveKnowledgeDir(appDir).knowledgeDir;

  if (command === 'cleanup-comments') {
    const result = cleanupResolvedComments(knowledgeDir, Boolean(flags.get('dry-run')));
    console.log(JSON.stringify(result, null, flags.get('compact') ? 0 : 2));
    return;
  }

  const includeDrafts = !flags.get('public');
  const index = buildNexusIndex(knowledgeDir, { includeDrafts });
  const compact = Boolean(flags.get('compact'));

  let result: unknown;

  // A silently ignored filter would return the wrong notes
  if (flags.has('category')) throw new Error('--category was replaced by --tag. Run: tags');
  const tags = listFlag(flags.get('tag'), 'tag');

  switch (command) {
    case 'tags': {
      result = listTags(index);
      break;
    }
    case 'list': {
      const review = flags.get('review');
      if (review !== undefined && review !== 'fresh' && review !== 'reviewed') {
        throw new Error('--review must be fresh or reviewed');
      }
      const since = flags.get('since');
      if (since !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(since))) {
        throw new Error('--since must be YYYY-MM-DD');
      }
      const limit = flags.get('limit');
      if (limit !== undefined && !(Number.isInteger(Number(limit)) && Number(limit) > 0 && limit !== true)) {
        throw new Error('--limit must be a positive integer');
      }
      const concepts = listFlag(flags.get('concept'), 'concept');
      for (const id of concepts) {
        if (!index.concepts.some((c) => c.concept_id === id)) {
          throw new Error(`Unknown concept: ${id}. Find IDs with: search <query> --type concept`);
        }
      }
      result = listDocuments(
        index,
        { tags, concepts, review, updatedSince: since as string | undefined },
        limit === undefined ? undefined : Number(limit),
      );
      break;
    }
    case 'overview': {
      result = getGraphOverview(index);
      break;
    }
    case 'search': {
      const query = positionals.slice(1).join(' ').trim();
      if (!query) {
        throw new Error('Missing search query. Usage: search <query>');
      }
      const limitRaw = flags.get('limit');
      const typeRaw = flags.get('type');
      const type =
        typeRaw === 'concept' || typeRaw === 'document' || typeRaw === 'all'
          ? typeRaw
          : 'all';
      result = searchNexus(index, query, {
        limit: typeof limitRaw === 'string' ? Number(limitRaw) : undefined,
        type,
        tags,
      });
      break;
    }
    case 'sections': {
      const query = positionals.slice(1).join(' ').trim();
      if (!query) {
        throw new Error('Missing search query. Usage: sections <query>');
      }
      const limitRaw = flags.get('limit');
      result = searchSections(index, query, {
        limit: typeof limitRaw === 'string' ? Number(limitRaw) : undefined,
        tags,
      });
      break;
    }
    case 'subgraph': {
      const conceptId = positionals[1];
      if (!conceptId) {
        throw new Error('Missing concept_id. Usage: subgraph <concept_id>');
      }
      const hopsRaw = flags.get('hops');
      result = getConceptSubgraph(index, conceptId, {
        hops: typeof hopsRaw === 'string' ? Number(hopsRaw) : undefined,
        includeDocs: !flags.get('no-docs'),
      });
      break;
    }
    case 'path': {
      const fromId = positionals[1];
      const toId = positionals[2];
      if (!fromId || !toId) {
        throw new Error('Missing node IDs. Usage: path <from_id> <to_id>');
      }
      const maxDepthRaw = flags.get('max-depth');
      result = findConceptPath(index, fromId, toId, {
        maxDepth: typeof maxDepthRaw === 'string' ? Number(maxDepthRaw) : undefined,
        includeDocs: flags.get('include-docs') ? true : undefined,
      });
      break;
    }
    case 'doc': {
      const docId = positionals[1];
      if (!docId) {
        throw new Error('Missing doc_id. Usage: doc <doc_id>');
      }
      result = getDocumentDetail(index, docId, {
        includeComments: Boolean(flags.get('comments')),
        includeRaw: Boolean(flags.get('raw')),
      });
      break;
    }
    case 'annotations': {
      const annotations = listAnnotations(index, {
        includeResolved: Boolean(flags.get('all')),
      });
      if (flags.get('text')) {
        console.log(annotations.items.map(item => [
          `${item.title} (${item.docId})`,
          `  wiki/${item.bundleRelPath}/index.md`,
          ...(item.notesSection ? [`  備註:\n${item.notesSection}`] : []),
          ...(item.comments.length ? [`  comments.json:\n${item.comments.map(c => `  - [${c.resolved ? 'resolved' : 'open'}] ${c.body}\n    Quote: ${c.quote}`).join('\n')}`] : []),
        ].join('\n')).join('\n\n') || 'No annotations.');
        return;
      }
      result = annotations;
      break;
    }
    default:
      throw new Error(`Unknown command: ${command}. Run with --help for usage.`);
  }

  console.log(compact ? JSON.stringify(result) : JSON.stringify(result, null, 2));
}

try {
  main();
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(JSON.stringify({ error: message }));
  process.exit(1);
}
