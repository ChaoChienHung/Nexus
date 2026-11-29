# AGENTS

Root instructions and **repo-wide non-regression invariants** for **Nexus** (Node.js / TypeScript + React/Vite local-first knowledge reader, editor, indexer, and graph engine). Shared terminology, repository map, and setup live in `README.md`.

## Commands

Run the smallest relevant check first; run all gates inside `app/` before handoff or cross-module changes:

```bash
cd app && npm run typecheck   # TypeScript type check
cd app && npm test            # Unit & round-trip regression tests
cd app && npm run index       # Ontology/document validation & generated index
cd app && npm run build       # Production client/server build
```

## Boundaries

### Always

- Read `README.md` (`Terminology` and `Repository Map`) before editing; check `HANDOFF.md` and `git status --short` when resuming work, and inspect `app/package.json` before adding libraries.
- Read the matching subsystem contract in the routing table below before editing schemas, indexers, UI, or composable integrations; reuse existing components, clients, and design tokens.
- Keep documentation coherent as a whole, follow plain portable Markdown rules (blank line when exiting nested bullets to top-level), and verify both desktop and mobile viewports for UI changes.
- Review your diff, relevant checks, generated files, and user-visible behavior before concluding; update `HANDOFF.md` (`<= 2,000` tokens, hard limit `6 KiB UTF-8`) without copying backlog from `TODO.md`.

### Ask first

- Installing new dependencies, scaffolding frameworks, performing destructive data changes, renaming workspace folders, pushing, or deploying (unless authorized).
- When a contract is ambiguous or a fix crosses subsystem boundaries into a large refactor: report verified facts and the smallest workable option, then ask for the missing decision.

### Never

- Commit secrets, API keys, tokens, credentials, or local environment files (`app/.env.local`).
- Write private personal notes into the public `knowledge/` demo showcase (check `app/.env.local` for `NEXUS_KNOWLEDGE_DIR`, e.g., `../../Nexus-Vault`, first).
- Hand-edit generated outputs (`.generated/nexus-index.json`), maintain a second manual `INDEX.md`, or hard-code duplicated concept definitions / manual graph edges.
- Treat unassigned items in `TODO.md` or `REVIEW.md` as active work to resume.

## On-demand subsystem contracts

Delegate subsystem schemas, architecture specs, and operational guides so this root prompt stays compact:

| Subsystem | Scope | Contract |
| --- | --- | --- |
| Data Schema | Document, ontology & index JSON/frontmatter schemas | `docs/specs/data-schema.md` |
| Composable Suite | Nexus + Mentorion integration boundary | `docs/architecture/composable-suite.md` |
| Retrieval & Graph | Ranking, BM25 retrieval & Knowledge Graph pruning | `docs/architecture/ranking-and-indexing.md`, `docs/architecture/graph-pruning.md` |
| Guides | Note authoring, writing philosophy & graph/index CLI | `docs/guides/` (`create-note.md`, `writing-philosophy.md`, `updating-index.md`, `updating-knowledge-graph.md`, `private-vault-setup.md`, `agent-query-cli.md`) |
| Agent Engineering | Guardrails, provenance, evals & workflows | `docs/agents/` (`guardrails.md`, `provenance.md`, `evals.md`, `workflows.md`) |

## Repo-wide non-regression invariants

- **Compiled Single Source of Truth**: `wiki/` Document Bundles and `data/ontology/concepts.json` are compiled deterministically by `npm run index`; no manual `INDEX.md` or duplicate metadata stores.
- **Plain-Text Round-Trip Fidelity**: All `.md` and `.json` files must stay readable in plain Git/Markdown tools without the app; in-Reader edits, sentence `comments.json`, and `## 備註` writers must never corrupt unrelated frontmatter or body text.
- **Public vs. Private & External Read-Only Boundary**: `knowledge/` is public demo content only (`draft`/private content excluded from public listings/builds); `raw/` is AI read-only; external suites like Mentorion treat `Nexus-Vault` as read-only and only sync lightweight `review: reviewed` state via Nexus API.
- **Minimal Toolchain**: Core vault workflow must remain usable with plain Markdown + Git alongside a minimal Node.js/TypeScript toolchain for `app/`.

## Engineering discipline & tracking

- **Turn repeated mistakes into executable constraints**: Reproduce recurring bugs or review findings, tighten the module/schema boundary where feasible, and write regression tests before fixing high-risk writers or indexers.
- **Documentation ownership**: Keep `README.md` for humans and repository map (update only when folder responsibility changes), `AGENTS.md` + `docs/` for contracts and invariants, `HANDOFF.md` for the latest stopping point, `TODO.md` for unfinished tasks, and `REVIEW.md` for completed work awaiting review.
