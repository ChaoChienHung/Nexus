# Agent Guardrails

This document complements [AGENTS.md](../../AGENTS.md) (which keeps session-entry invariants concise) by separating judgment-based soft rules from deterministic hard guardrails across any agent tool (Antigravity, Claude Code, Codex, Cursor, etc.).

## Soft Rules vs. Hard Guardrails

Keep tone, writing philosophy, and exploratory guidance in Markdown prose; enforce non-negotiable data schemas, private/public isolation, and build invariants with deterministic commands and tests rather than relying on prompt memory alone.

| Layer | Purpose | Where it lives in Nexus |
| --- | --- | --- |
| **Soft Rules (Prose)** | Writing mindset, note quality, collaboration pacing, review checklists | `AGENTS.md`, `docs/guide/writing-philosophy-guide.md`, `docs/workflows/create-note-workflow.md` |
| **Hard Guardrails (Deterministic)** | Catch TypeScript regressions, round-trip corruption, broken links, and private/public boundary leaks | `cd app && npm run typecheck`, `cd app && npm test`, `cd app && npm run index`, `cd app && npm run build`, `app/.env.local` (`NEXUS_KNOWLEDGE_DIR`) |

## Non-Negotiable Boundaries

- **Public Engine vs. Private Vault**: Always check `app/.env.local` (`NEXUS_KNOWLEDGE_DIR`) before touching personal notes; never write private notes into `Nexus/knowledge/`.
- **`raw/` Is AI Read-Only**: Raw clippings, PDFs, and transcripts under `raw/` serve as provenance anchors and must never be edited or deleted by automated workflows.
- **SSOT Integrity**: Edit only `wiki/**/index.md`, `comments.json`, and `data/ontology/concepts.json`; never hand-edit `.generated/` outputs or maintain a parallel manual `INDEX.md`.

## Fact-Check Before Ingestion

Any new information the owner supplies for a vault (pasted text, images, summaries, links, or claims stated in chat) must be verified and corrected **before** it is written into `wiki/` or `data/ontology/concepts.json`, whether the target is the private vault or the public `knowledge/` showcase.

1. **Check against your own knowledge first**: Review each substantive claim (definitions, formulas and derivations, numbers, dates and versions, attributions, causal explanations, code or API behavior) and flag anything that looks wrong, ambiguous, outdated, or that you cannot confidently confirm.
2. **Search the web for anything doubtful**: For every flagged claim, and for time-sensitive or recent facts, search externally and compare against accessible primary sources (papers, official documentation, original articles), using independent secondary sources for context. A search snippet or citation list alone is not evidence.
3. **Write only verified content**: Ingest a claim only once it is confirmed or corrected. Fix clear errors in the written note and cite the source that settles them. If a discrepancy stays unresolved or the evidence is inaccessible, do not present the claim as established: ask the owner, or keep it with an explicit unverified caveat and the conflicting sources.
4. **Report the check**: Tell the owner which claims were confirmed, which were corrected (original → corrected, with source), and which remain unresolved, including any pasted claim that contradicts an existing note.
