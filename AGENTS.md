# AGENTS

Root instructions and **repo-wide non-regression invariants** for **Nexus** (Node.js / TypeScript + React/Vite local-first knowledge reader, editor, indexer, and graph engine). Shared terminology, repository map, everyday workflow, and the only full documentation-ownership map live in `README.md`; `docs/` classification and feature-to-doc routes live in `docs/README.md`.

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

- Read `README.md` (Terminology, Repository Map, and Documentation ownership) and `docs/README.md` (feature navigation) before editing; check `HANDOFF.md` and `git status --short` when resuming work, and inspect `app/package.json` before adding libraries.
- Read the matching subsystem contract (routed from `docs/README.md`) before editing schemas, indexers, UI, or composable integrations; reuse existing components, clients, and design tokens.
- Keep documentation coherent as a whole, follow plain portable Markdown rules (blank line when exiting nested bullets to top-level), and verify both desktop and mobile viewports for UI changes.
- When discussing or teaching concepts with the user, present design rationales and derivations as an unbroken causal logic chain (fact/constraint -> broken assumption/conflict -> core invariant -> solution) rather than jumping straight to conclusions; see `docs/guide/writing-philosophy-guide.md`.
- Before writing new user-supplied information into any vault, fact-check it per [Agent Guardrails (Fact-Check Before Ingestion)](docs/agents/guardrails.md#fact-check-before-ingestion): check it against your own knowledge, search the web for anything doubtful, and write only verified or corrected content, reporting each correction.
- Review your diff, relevant checks, generated files, and user-visible behavior before concluding; report what was verified and what was not.
- Update `HANDOFF.md` when in-progress state changes or when no work remains (`<= 2,000` tokens, hard limit `6 KiB UTF-8`) without copying backlog from `TODO.md`.

### Ask first

- Installing new dependencies, scaffolding frameworks, performing destructive data changes, renaming workspace folders, pushing, or deploying (unless authorized).
- When a contract is ambiguous or a fix crosses subsystem boundaries into a large refactor: report verified facts and the smallest workable option, then ask for the missing decision.

### Never

- Commit secrets, API keys, tokens, credentials, or local environment files (`app/.env.local`).
- Write private personal notes into the public `knowledge/` demo showcase (check `app/.env.local` for `NEXUS_KNOWLEDGE_DIR`, e.g., `../../Nexus-Vault`, first).
- Hand-edit generated outputs (`.generated/nexus-index.json`), maintain a second manual `INDEX.md`, or hard-code duplicated concept definitions / manual graph edges.
- Treat unassigned items in `TODO.md` or `REVIEW.md` as active work to resume.

## Documentation & Skills

Delegate detailed rules to focused files so this root prompt stays compact.

`docs/` contains:

- Exact schemas and algorithms (`specs/`)
- Repo-specific step-by-step procedures (`workflows/`) and judgment guides (`guide/`)
- Design rationale (`design/`), implementation notes (`tech/`), and the portable agent pack (`agents/`)

Use `docs/README.md` to find the subsystem contract (data schema, composable suite, retrieval & graph, note authoring, agent engineering) before editing.

This repo has no `skills/` folder. The portable `nexus-query` Global Skill template lives in `docs/guide/agent-query-cli-guide.md` and is installed outside the repo.

## Repo-wide non-regression invariants

- **Compiled Single Source of Truth**: `wiki/` Document Bundles and `data/ontology/concepts.json` are compiled deterministically by `npm run index`; no manual `INDEX.md` or duplicate metadata stores.
- **Plain-Text Round-Trip Fidelity**: All `.md` and `.json` files must stay readable in plain Git/Markdown tools without the app; in-Reader edits, sentence `comments.json`, and `## 備註` writers must never corrupt unrelated frontmatter or body text.
- **Public vs. Private & External Read-Only Boundary**: `knowledge/` is public demo content only (`draft`/private content excluded from public listings/builds); `raw/` is AI read-only; external suites like Mentorion treat `Nexus-Vault` as read-only and only sync lightweight `review: reviewed` state via Nexus API.
- **Minimal Toolchain**: Core vault workflow must remain usable with plain Markdown + Git alongside a minimal Node.js/TypeScript toolchain for `app/`.

## Engineering discipline & tracking

- **Turn repeated mistakes into executable constraints**: Reproduce recurring bugs or review findings, tighten the module/schema boundary where feasible, and write regression tests before fixing high-risk writers or indexers.
- **Documentation ownership**: `README.md` (Documentation ownership) is the only full map of which file owns what; elsewhere, link to it in one line. Do not duplicate file-by-file maps or backlogs; update `docs/README.md` when routing changes and the `README.md` Repository Map only when a folder's responsibility changes.
