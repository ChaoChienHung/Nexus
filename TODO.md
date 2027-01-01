# TODO

Confirmed product and architecture decisions live in `docs/design/design-decisions.md`.

## Task rules

- Write one task per checkbox. Before starting, write its context, deliverables, and acceptance, so that anyone can tell why it matters and what they will get.
- Give each task the next free `T-001` number and keep it when the task moves to `REVIEW.md`; the two files share one sequence. Add `P0..P4` after the id only when the priority is known.
- Fields: Agent-friendly tasks use **Context**, optional **Scope**, **Acceptance**, and **Deliverables** (nested checkboxes: things the reader can open, run, or see). Author-driven tasks use **Context**, **Decision needed**, **Acceptance**.
- Record scope and dependencies (`Depends on`) only when they affect implementation.
- When the work is done, move the whole entry to `REVIEW.md` and fill in what was actually delivered (`[x] promised — delivered, and where`), plus **Evidence** and **Review focus**. Do not rewrite what was promised.
- Keep long-term ideas here until they are accepted, rejected, or completed.
- A task may be a broad direction with optional sub-items nested two spaces under it (`  - [ ]`). Put acceptance on the parent when the sub-items are steps toward it, or on each sub-item when they ship separately.
- Check a parent only after every sub-item is checked or removed; `python3 tools/check_docs.py` flags a checked item with an unchecked sub-item.

## Task classification

- `P0..P4` describe importance and impact, not implementation cost.
- `Agent-friendly`: clear rules and acceptance; can be delegated with little confirmation.
- `Author-driven`: depends on the owner's judgment, taste, naming, direction, or writing intent.
- Quick test: if the core is "build it", it leans Agent-friendly; if the core is "decide what it should be or say", it leans Author-driven. High priority does not imply Author-driven.

## Agent-friendly

- [ ] T-001 Add user-initiated research and note enrichment in Reader
  - **Context:** User-requested; Ask Vault already supports external LLM providers, but no research/create/enrich UI exists.
  - **Scope:** Documents + topic entry and source/synthesis note action, local discovery, external source research, decision and progress display, and result navigation.
  - **Acceptance:** A user can start research on a topic from the Reader, see progress and decisions, and navigate to the created or enriched note; `cd app && npm run typecheck && npm test && npm run index && npm run build` pass.
  - **Deliverables:**
    - [ ] A research entry in the Reader (Documents + topic, and an action on source/synthesis notes).
    - [ ] Progress and decision display while research runs, with navigation to the created or enriched note.

## Author-driven

- [ ] T-002 Review Nexus v0 Reader UX, schema, and sample content and decide next feature priorities
  - **Context:** Follows the Nexus v0 Reader review (`REVIEW.md`, T-014), whose review focus asks for next feature priorities to be decided here.
  - **Decision needed:** Next feature priorities (e.g., creating new docs/concepts from UI, static GitHub Pages export, inline Ontology hover-cards), after reviewing on `http://localhost:4321`.
  - **Acceptance:** Chosen priorities are recorded as tasks in this file.

## Discussion

- Define concrete conventions for `outputs/` (e.g., cross-note syntheses, health-check reports, and optional batch-processing logs when AI resolves `comments.json` / `## 備註` annotations), evaluate Reader UI support for hiding/showing `resolved: true` comments, and support scheduled/batch agent workflows (e.g., via `/schedule` or CLI) for periodic vault health checks (orphan notes, missing concept links) and synthesis digests.
- Apply the **Abstract → Analogy → Minor Details** writing mindset as a default template/checklist when drafting or refining notes (short paragraphs, rough analogy first, calibrate nuances just-in-time), with optional per-category note templates.
- Static read-only build export for publishing Nexus snapshots to GitHub Pages.
- Concept hover-cards inside the Reader (using Ontology `contexts` to show "what it is + what it does" inline). *(Implemented; awaiting review in `REVIEW.md`.)*
- **Section-level (Heading-based) deep-linking & read-only transclusion:** Support `[[doc.id#heading]]` (scroll-and-highlight jump to a specific section) and `![[doc.id#heading]]` (live read-only embed of tables, formulas, or key takeaways with single-source updates) while keeping `.md` 100% standard plain text; also enables Mentorion quizzes/reviews to link back to exact note sections. *(Implemented; awaiting review in `REVIEW.md`.)*
- **`raw/` Inbox & Provenance Tracking:** Add a lightweight `Raw Inbox` view in the Reader to drag-and-drop raw sources (PDFs, clippings, transcripts) into `raw/`, track compilation status (`pending` vs. `compiled` into `wiki/`), and support clickable provenance anchors (e.g., `raw/paper.pdf#page=12`) from distilled Evergreen notes back to original sources. *(Implemented; awaiting review in `REVIEW.md`.)*
- **Scoped Knowledge Subsets & Multi-Vault Switching:** Allow scoping search, Knowledge Graph views, and `nexus-query` CLI queries to specific tags, plus switching between multiple vaults/workspaces in Reader Settings (e.g., private `Nexus-Vault`, project-specific vaults, or public demo `knowledge/`). *(Implemented; awaiting review in `REVIEW.md`.)*
- Knowledge Graph views: Concept-only Graph vs Full Nexus Graph (Concepts + Documents) vs Local Graph for the active document. *(Replaced on 2026-12-23 by one-note and one-tag views.)*
- Knowledge Graph scaling roadmap (as node & citation counts grow):
  - **Mid-term (100–500 nodes):** Add interactive filters (by edge type toggle for `explains` vs `mentions` / Concept relations), Local Graph 1-hop / 2-hop depth toggle, and Semantic Zoom (hide secondary labels when zoomed out to prevent hairball clutter).
  - **Long-term (500+ nodes):** Upgrade renderer from SVG + $O(V^2)$ layout to 2D Canvas/WebGL + Barnes-Hut ($O(V \log V)$) or indexer-precomputed layout coordinates; optionally add an experimental 3D star-map view as a toggleable showcase mode while keeping filtered 2D as the primary workspace.
- Optional Tauri desktop wrapper later if a standalone desktop icon is desired.
- **Hybrid GraphRAG with Heading-Level Chunking (Long-term):** Index `.md` files at natural `##` / `###` section granularity into a regenerable local vector index under `.generated/` (e.g., `sqlite-vec` or lightweight local embeddings, zero Git pollution) alongside BM25 + 1–2 hop graph traversal and optional category scoping in `app/server/query.ts`.
- **Optional In-Reader "Ask Vault" Side-Panel:** A lightweight reading-time Q&A panel inside `localhost:4321` scoped to the active note or selected category subset, powered by `query.ts` retrieval + pluggable local (Ollama / `llama.cpp`) or cloud LLM backends, returning clickable section/source citations. *(Implemented; awaiting review in `REVIEW.md`.)*
- Optional thin `stdio` MCP wrapper over `app/server/query.ts` if shell-less LLM apps (e.g., Claude Desktop) later need direct Nexus access.
- Composable Mentorion integration (Nexus as Composition Hub, see `docs/design/composable-suite-design.md`): optionally mount a running Mentorion API (`MENTORION_API_URL`) to surface SM-2 next-review status, Review Calendar, and Quiz flows directly inside Nexus while keeping both projects 100% standalone-usable over an open, user-customizable Document Schema.
