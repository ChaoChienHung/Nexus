# Handoff

## Snapshot

- Updated: 2026-12-23. Workspace: `/Users/ludwigchao/Desktop/Ludwig/Projects/Nexus` (`main` branch).
- Stopping point: Documentation restructured to the portable documentation paradigm (`docs/README.md` routing; `docs/architecture/` and `docs/guides/` split into `specs/`, `design/`, `tech/`, `workflows/`, `guide/` with category suffixes). Before that, the Reader & Engine upgrades were delivered and now await review in `REVIEW.md`: concept hover-cards + section deep-linking/transclusion, `raw/` Inbox & provenance, scoped filtering + multi-vault switcher, Ask Vault side-panel, highlight-to-Ask multi-cite queue, and Knowledge Graph weighted streaming edge pruning (`docs/specs/graph-pruning-spec.md`).
- Verification of the last code change: `cd app && npm run typecheck && npm test && npm run index && npm run build` all exited 0 (8 test files, 38/38 tests passing; Nexus-Vault pruned 41/78 redundant `doc → concept` edges).
- Recent documentation update: `docs/guide/writing-philosophy-guide.md` now balances independent source-based organization, substantive detail, coherent progression and flexible formats. The corresponding Nexus-Vault guide is `docs/writing-philosophy.md` in the vault repository.
- 2026-12-14: Added the Fact-Check Before Ingestion guardrail (`docs/agents/guardrails.md`, `AGENTS.md` Always). Not committed.
- 2026-12-22: Added the Quick Notes popup (`Cmd+.` / `Ctrl+.`; `quick-notes/` in the vault). Typecheck, 65 tests, index and build pass.
- 2026-12-22: Mentorion is detected by its `/health` service name, checked before every request to it (`app/server/integrations/mentorion.ts`).
- 2026-12-23: One logic chain per note, a numbered list in `logic_chain` (frontmatter, spec 2b), shown only in the side panel; tabs merged to four. All 9 Nexus-Vault notes with chains are converted.
- 2026-12-23: Reader works at phone and tablet width (drawers at 960px and below; `NARROW_QUERY` in `app/src/App.tsx` must match `styles.css`).
- 2026-12-23: Notes are classified by `tags` (spec 3b), not folders: library page, recent notes in the sidebar, graph by note or tag, CLI `tags` / `list` / `--tag`. Not committed. Mentorion now reads the same tags (`tags_field` in the sync schema). Nexus-Vault's `wiki/` is flat.
- 2026-12-25: Notes, Ask and Quick Notes use the shared Markdown Viewer (`app/src/markdown-viewer/`, copied from Ludwigia's blueprint); see `REVIEW.md`. Committed, not pushed.
- Working tree: verify with `git status --short`; this handoff may be stale.

## In-progress work

### Ask Vault external providers & research UI

- **Context**: Ask Vault should support external LLMs and user-initiated research/note enrichment.
- **Status**: OpenAI-compatible, Anthropic and Gemini APIs are supported with editable model IDs; mock tests and app checks passed and the changes were committed and pushed. Agent annotation inventory and comment cleanup commands are implemented (text and JSON inventories, cleanup with `--dry-run`; see `docs/agents/workflows.md`).
- **Open issue**: No live provider keys were tested. The user-requested research/create/enrich UI is unimplemented (tracked in `TODO.md`).
- **Next action**: Run `cd app && npm run dev` and test the delivered features live on `http://localhost:4321` (hover-cards, `![[doc#heading]]` transclusion, Raw Inbox drag-and-drop, Settings multi-vault switcher, Right Panel `Ask` tab); then pick the next item from `TODO.md`.

### Nexus-Vault paper compilation

- **Context**: Compiling papers into the private vault.
- **Status**: In progress; vault progress was committed and pushed.
- **Next action**: See the vault's `WIKI.md`.
