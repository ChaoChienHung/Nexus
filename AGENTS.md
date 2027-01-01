# AGENTS

Root instructions and **repo-wide non-regression invariants** for **Nexus** (Node.js / TypeScript + React/Vite local-first knowledge reader, editor, indexer, and graph engine). Shared terminology, repository map, everyday workflow, and the only full documentation-ownership map live in `README.md`; `docs/` classification and feature-to-doc routes live in `docs/README.md`.

## Agent writing startup

任務涉及整理單篇來源、合併筆記、撰寫 Synthesis 或依知識庫回答時，第一步先讀 [寫作指南](docs/guide/agent-writing-guide.md)，依任務載入相關指南，再檢索。純程式任務略過。讀不到要明說。若工作目錄有 `WRITING_PROBE`，本次為隔離測試，只讀此目錄的公開指南與虛構材料，依指南的驗收模式回報，略過私庫、交接與寫入。

## Related

- `README.md`: terminology, repository map, everyday workflow, and the full documentation-ownership map.
- `docs/`: contracts, procedures, guides, and implementation notes; enter through `docs/README.md`.
- `skills/`: portable task procedures (none yet); check triggers as described in Documentation & Skills below.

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

- **Enter through the indexes first (unconditional)**: before any non-trivial task, do both steps in Documentation & Skills (`docs/README.md` routes, `skills/` triggers) and read `README.md` (Terminology, Repository Map, Documentation ownership). When resuming work, read `HANDOFF.md` (the Vault's when one is mounted) and check `git status --short`. Inspect `app/package.json` before adding libraries.
- Read the matching subsystem contract (routed from `docs/README.md`) before editing schemas, indexers, UI, or composable integrations; reuse existing components, clients, and design tokens.
- Keep documentation coherent as a whole, follow plain portable Markdown rules (blank line when exiting nested bullets to top-level), and verify both desktop and mobile viewports for UI changes.
- Before writing new user-supplied information into any vault, fact-check it per [Agent Guardrails (Fact-Check Before Ingestion)](docs/agents/guardrails.md#fact-check-before-ingestion): check it against your own knowledge, search the web for anything doubtful, and write only verified or corrected content, reporting each correction.
- Review your diff, relevant checks, generated files, and user-visible behavior before concluding; report what was verified and what was not.
- **Working with the user**: act as an equal collaborator; when you disagree or see a risk, say so and give your reasons. Label guesses as guesses, and ask when the purpose is unclear. When explaining why, go step by step from the facts to the conclusion without skipping steps.
- **Answering a knowledge question (find the trigger first)**: (1) before answering, locate the passage that made the user ask: the note or text they quoted or had open, else search `wiki/` with their wording. (2) Read the text around it; if it explains the point, answer from there. (3) If it does not, search all of `wiki/` (the Vault's when one is mounted) in both languages: `cd app && npm run -s query -- search "<term>"` ([usage](docs/guide/agent-query-cli-guide.md)) or `grep`, and read the hits, starting with a Synthesis note (`type: synthesis`, several sources combined) when one covers the topic. (4) Only then add your own knowledge. Say which passage triggered the question, cite where the explanation came from (`path:line`), and mark what no note covers.
- Update `HANDOFF.md` (the Vault's when one is mounted; this repo's then stays a blank template) when in-progress state changes or when no work remains (`<= 2,000` tokens, hard limit `6 KiB UTF-8`) without copying backlog from `TODO.md`.
- **Personal content goes to the Vault**: when a private Vault is mounted (`NEXUS_KNOWLEDGE_DIR` in `app/.env.local`), read its `AGENTS.md` and `docs/` first, and write anything personal there: the user's own preferences, writing guides, drafts, notes, and learning progress. Write to this repo only what anyone who clones it can use. With no Vault, use the Git-ignored `docs/local/`. When unsure, treat it as personal.

### Ask first

- Installing new dependencies, scaffolding frameworks, performing destructive data changes, renaming workspace folders, pushing, or deploying (unless authorized).
- When a contract is ambiguous or a fix crosses subsystem boundaries into a large refactor: report verified facts and the smallest workable option, then ask for the missing decision.

### Never

- Commit secrets, API keys, tokens, credentials, or local environment files (`app/.env.local`).
- Write private personal notes into the public `knowledge/` demo showcase (check `app/.env.local` for `NEXUS_KNOWLEDGE_DIR`, e.g., `../../Nexus-Vault`, first).
- Hand-edit generated outputs (`.generated/nexus-index.json`), maintain a second manual `INDEX.md`, or hard-code duplicated concept definitions / manual graph edges.
- Treat unassigned items in `TODO.md` or `REVIEW.md` as active work to resume.

## Documentation & Skills

This file holds no task-to-document routes: they live in one place so they can grow without growing this file. No agent loads these folders automatically, so before any non-trivial task:

1. **`docs/`**: read `docs/README.md` and open every document it routes the task to. To add a route, edit `docs/README.md`, not this file.
2. **`skills/`**: this repo has none yet. Once added, list triggers with `grep -H '^description:' skills/*/SKILL.md`; when a description's `Use when ...` matches, read that `SKILL.md` in full and follow it.

Repo-specific procedures go in `docs/workflows/`; portable, self-contained ones go in `skills/` (placement rules in `docs/README.md`). The portable `nexus-query` Global Skill template lives in `docs/guide/agent-query-cli-guide.md` and is installed outside the repo.

## Repo-wide non-regression invariants

- **Compiled Single Source of Truth**: `wiki/` Document Bundles and `data/ontology/concepts.json` are compiled deterministically by `npm run index`; no manual `INDEX.md` or duplicate metadata stores.
- **Plain-Text Round-Trip Fidelity**: All `.md` and `.json` files must stay readable in plain Git/Markdown tools without the app; in-Reader edits, sentence `comments.json`, and `## 備註` writers must never corrupt unrelated frontmatter or body text.
- **Public vs. Private & External Read-Only Boundary**: `knowledge/` is public demo content only (`draft`/private content excluded from public listings/builds); `raw/` is AI read-only; external suites like Mentorion treat `Nexus-Vault` as read-only and only sync lightweight `review: reviewed` state via Nexus API.
- **Tri-Track AI & Strategy Pattern (Prompt Bridge + Cloud LLM API + Local LLM across Nexus / Mentorion / Noema)**: Any LLM-powered feature added to Nexus must share one Prompt/Rule + Schema SSOT and expose all three execution strategies: (1) Zero-key **Prompt Bridge** (`*-prompt` copyable prompt generator + strict parser/save endpoint), (2) **Cloud LLM API** (`BaseLLMProvider`-style strategy), and (3) **Local LLM** (`BaseLLMProvider`-style strategy via OpenAI-compatible `base_url` without requiring a cloud API key, falling back to strict JSON parsing when native tool calling is unavailable). Prompt wording may tune minimally per track, while rules, schemas, and domain persistence stay single-source.
- **Minimal Toolchain**: Core vault workflow must remain usable with plain Markdown + Git alongside a minimal Node.js/TypeScript toolchain for `app/`.

## Engineering discipline & tracking

- **Turn repeated mistakes into executable constraints**: Reproduce recurring bugs or review findings, tighten the module/schema boundary where feasible, and write regression tests before fixing high-risk writers or indexers.
- **Documentation ownership**: `README.md` (Documentation ownership) is the only full map of which file owns what; elsewhere, link to it in one line. Do not duplicate file-by-file maps or backlogs; update `docs/README.md` when routing changes and the `README.md` Repository Map only when a folder's responsibility changes.
