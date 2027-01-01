# REVIEW

Completed work awaiting review. Entries use the format in `TODO.md` (Task rules); ids share one sequence with `TODO.md`. Entries written before that format did not record their original context, acceptance or promises, so those fields say `Not recorded` and each deliverable lists what was delivered.

## Awaiting review

Compare each deliverable with what was promised, then read the review focus. To accept, tick the top checkbox. To ask for changes, add a `**Feedback:**` line under the entry.

- [ ] T-024 Viewer update: SVG inside a sentence
  - **Context:** Requested by the author (2027-01-01), after the shared Viewer was fixed for Mentorion.
  - **Acceptance:** The copy in `app/src/markdown-viewer/` equals the blueprint again, and notes look as before.
  - **Deliverables:**
    - [x] An SVG without a width is visible inside a line of text; before, its width was zero.
    - [x] `app/src/viewerLabels.ts` has the three new labels. The new `cornerZoom` and `renderSummary` are not used in Nexus yet.
  - **Evidence:** Typecheck, 92 tests and build pass. Checked in a browser on a copy of the sample notes at 375px and 1280px: a picture in a sentence, alone, side by side, and enlarged. Not checked on Nexus-Vault or a real phone.
  - **Review focus:** None beyond normal reading.

- [ ] T-003 Copy an Ask question as a prompt
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] The Ask tab has a copy button beside Send. It copies the rules, matching notes, citations, earlier turns and the question as one text for any AI, with no key or model. This completes the three tracks in `AGENTS.md`; all three share one set of rules in `app/server/ask.ts`.
  - **Evidence:** Typecheck, 91 tests and build pass. One test checks that the copied text contains everything the Ollama track sends. Copied from the Ask tab in a browser on the sample notes.
  - **Review focus:** Whether the icon alone is clear enough.

- [ ] T-004 Updated Viewer, note types and Synthesis first
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Spaces before a line show as an indent, headings are numbered (the file is not changed), H4–H6 are larger than the text, and formula-heavy notes skip layout off screen. Jumps to a heading or comment are now instant, because a smooth scroll missed its target once blocks are skipped. The library and the Reader label each note Wiki or Synthesis. Search, section search and related notes multiply the text score of Synthesis notes by 1.2.
  - **Evidence:** Typecheck, 90 tests and build pass. Checked in a browser on a copy of Nexus-Vault, light at 375px and dark at 1280px: labels, numbers, heading sizes, and three contents jumps on a note with 192 formulas (178–191 skipped off screen). Comment jumps and a real phone were not tried.
  - **Review focus:** Whether numbered headings are too much.

- [ ] T-005 Contents list, pictures side by side, clearer headings
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] The Reader has a contents list that opens as a full-height sidebar from the right edge of the article. Pictures on neighbouring lines share a row, file names with spaces work, quotes separated by blank lines are joined, and heading levels differ more in size. New notes keep their pictures in `img/`.
  - **Evidence:** Typecheck, tests and build pass. Checked in a browser on a copy of Nexus-Vault: light and dark at 1440px, and light at 375px.
  - **Review focus:** Heading sizes and the position of the contents handle beside the side panel.

- [ ] T-006 Shared Markdown Viewer
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Notes, Ask answers and Quick Notes use the shared Viewer. Images, SVG and HTML figures open enlarged with zoom and drag; wide tables and formulas scroll on their own; code has colors, line numbers and a copy button; bare URLs are shortened or shown as cards. Raw HTML now shows as text. The unused `marked` package was removed. The writing guide now says `->` chains are for explaining to the user, not for the article.
  - **Evidence:** Typecheck, tests, index and build pass. All 122 notes in a copy of Nexus-Vault compared with the old renderer; no text was lost and the existing comment is still found. Checked in a browser: tables, an SVG note, enlarged view, a term link, light and dark, and phone width.
  - **Review focus:** Not tried on a real phone. No HTML figure exists in the vault yet; that was tested only on a demo page.

- [ ] T-007 Tags, note library and scoped graph
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Notes carry 1–3 domain `tags` from a fixed list (`data/ontology/tags.json`, checked by the Indexer), replacing folder categories everywhere. A library page filters by text, tags and review state; the sidebar lists recently read notes instead of the tree. The graph shows one note or one tag; the whole-vault, concepts-only and grouped views are gone. The query CLI gained `tags`, `list` and `--tag` (replacing `--category`).
  - **Evidence:** Typecheck, 83 tests, index and build pass. Library, article, both graph views, search and sidebar checked in a browser on a copy of Nexus-Vault, at 1440px and 375px, light Chinese and dark English.
  - **Review focus:** Whether the tag graph is readable for your largest tags. Folders are not flattened yet.

- [ ] T-008 Logic chain and merged side-panel tabs
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Each note can carry one logic chain as a numbered list in `logic_chain` (frontmatter), shown and edited only in the side panel. The panel has four tabs: 註記 / Annotations (comments and notes), 脈絡 / Context (local graph and logic chain), terms, and Ask. The first two split into equal halves that scroll separately.
  - **Evidence:** Typecheck, 79 tests, index and build pass; reading, adding, editing with `*` points, conflicts, both languages and phone width checked in a browser. All 9 Nexus-Vault notes with chains were converted; graph links are unchanged.
  - **Review focus:** The policy iteration and Franco-Prussian War notes had several chains, now condensed to one; the war note's extra facts moved into its prose.

- [ ] T-009 Phone and tablet layout
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] At 960px and below, the article takes the full width, and the sidebar and right panel become drawers. Terminology, Raw Inbox, the graph and wide formulas fit phone width. Closing the right panel keeps unsaved notes and chains, on desktop too.
  - **Evidence:** Typecheck, 79 tests, index and build pass; all 122 notes in a copy of Nexus-Vault opened at 375px without widening the page; other views checked at 375px, the article also at 768px and 1440px.
  - **Review focus:** Try it on a real phone; selecting text to comment and dragging the graph by touch were not tested.

- [ ] T-010 Mentorion detection
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Nexus treats an address as Mentorion only when `/health` names the `mentorion` service, and checks this before syncing, generating questions, or forwarding any request. Before, any app at that address counted as Mentorion and could be sent document content.
  - **Evidence:** Typecheck, tests and build pass; checked read-only against the PiggyNest server on port 8000 and with a throwaway Mentorion.
  - **Review focus:** A Mentorion older than its `/health` endpoint now shows as offline.

- [ ] T-011 Quick Notes popup
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] A popup over any view (`Cmd+.` / `Ctrl+.` or the sidebar) for loose Markdown + LaTeX notes, stored as `quick-notes/<id>.md` in the active vault and kept out of the index. Unsaved drafts survive closing the popup and switching vaults.
  - **Evidence:** Typecheck, 65 tests, index and build pass; create, edit, pin, delete, conflict and vault-switch behavior checked in a browser against a throwaway vault, at 1440px and 375px, light and dark.
  - **Review focus:** Whether `quick-notes/` is the folder name you want in Nexus-Vault, since it will be committed there.

- [ ] T-012 External LLMs in Ask Vault
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] OpenAI-compatible, Anthropic Messages, and Gemini generateContent support custom endpoint, model ID, and key; existing OpenAI settings remain usable.
  - **Evidence:** Mock provider tests, typecheck, index and build pass.
  - **Review focus:** Live provider credentials were not tested; try each provider with a real key.

- [ ] T-013 Nexus schema specification and sample knowledge base
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Created `docs/specs/data-schema-spec.md`, `knowledge/data/ontology/concepts.json`, `knowledge/data/references.json`, and 2 sample Document Bundles (`clustering-foundations` with `comments.json`, and `first-principles-and-reverse-engineering`).
  - **Evidence:** All files written cleanly in this repo following the locked depth-agnostic Document Bundle and `Ludwigia`-compatible Ontology contracts.
  - **Review focus:** Confirm the sample `.md` frontmatter, `comments.json` anchoring format, and `concepts.json` relations feel right.

- [ ] T-014 Nexus v0 Reader + Local Read/Write API + Indexer + Knowledge Graph (`app/`)
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Modern minimal Vite + React + TypeScript Reader app (`app/`, Light & Zinc Dark themes, collapsible right drawer), `knowledge/notes/` with Title Case categories, recursive depth-agnostic Indexer, BM25 + structural-boost Top 3 concept-to-document ranking (`app/server/ranking.ts`), local REST API, direct Markdown editing, cross-tag DOM sentence-comment highlighting & two-way jump, surgical `## 備註` editor, scalable right-sidebar `Terminology` list & inspector with human-readable relation labels, `Cmd+K` search palette, editorial Terminology directory, spacious dot-grid SVG Knowledge Graph (11 Concept relation types + directional arrows + `Related Documents`), plus `docs/workflows/` (`create-note-workflow.md`, `updating-index-workflow.md`, `updating-knowledge-graph-workflow.md`), `docs/tech/ranking-and-indexing.md`, and `README.md` (`Why "Nexus"?`, `About`, `Features`, `Document Status`).
  - **Evidence:** `npm run typecheck`, `npm test` (8/8 passing), `npm run index` (2 docs, 8 concepts, 3 refs, 23 edges, 0 warnings), and `npm run build` all exited 0; live dev server verified on `http://localhost:4321`.
  - **Review focus:** Review the live Reader & Knowledge Graph UX on `http://localhost:4321` and decide next feature priorities in `TODO.md`.

- [ ] T-015 `raw/` → `wiki/` (SSOT) → `outputs/` Knowledge Layout & Vault AI Workflow (`Nexus` + `Nexus-Vault`)
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Renamed `notes/` to `wiki/` across `Nexus` (`app/server/indexer.ts`, `app/server/apiPlugin.ts`, `app/src/components/DocumentReader.tsx`, tests, `knowledge/wiki/`, and docs) and `Nexus-Vault`; added `raw/` (AI read-only input dropzone) and `outputs/` (evolving AI report folder); updated `Nexus/AGENTS.md` and `Nexus-Vault/AGENTS.md` (removing stale `references.json` rules) with Nexus-native `raw/` compilation, reading-annotation batch processing (`## 備註` + `comments.json`), and periodic health-check workflows.
  - **Evidence:** `npm run typecheck`, `npm test`, `npm run index` (both `Nexus-Vault` and demo `knowledge/` with 0 warnings), and `npm run build` all exited 0.
  - **Review focus:** Confirm the updated `AGENTS.md` workflows feel right and refine `outputs/` conventions after a few real `raw/` → `wiki/` + batch-annotation cycles.

- [ ] T-016 Reader UI polish (breadcrumbs + Markdown action buttons) & BM25 Top Related Documents relevance threshold
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Capped breadcrumb category segments to `max-width: 140px` with single-line ellipsis + `title` tooltips and prevented `.topbar-actions` / `編輯` button wrapping (`DocumentReader.tsx`, `styles.css`); added crisp bordered styling to Copy/Download Markdown buttons (`styles.css`); tightened BM25 unlinked (`semantic`) candidate filtering in `app/server/ranking.ts` (full canonical label/alias match, `MIN_SEMANTIC_BM25 = 1.5`, `MIN_SEMANTIC_RELATIVE_RATIO = 0.25`, and context stopword filtering) plus regression tests (`ranking.test.ts`) and updated `docs/tech/ranking-and-indexing.md`.
  - **Evidence:** `npm test` (13/13 passed), `npm run typecheck`, `npm run index` (verified all 18 `Nexus-Vault` concepts no longer pad to 3 with unrelated docs), and `npm run build` all exited 0.
  - **Review focus:** Check the breadcrumb segment width (`140px`), Copy/Download button borderlines, and updated `最相關文件` lists in the live Reader UI.

- [ ] T-017 Agent Knowledge Graph Query Engine, CLI (`npm run query`), & Global Skill Guide
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Added `app/server/query.ts` (`searchNexus`, `getConceptSubgraph`, `findConceptPath`, `getDocumentDetail`, `listAnnotations`, `getGraphOverview`), `app/server/cli-query.ts` (`npm run query -- ...` with `--public`, `--vault`, `--compact`), Vitest suite `app/server/__tests__/query.test.ts` (5 tests), `docs/guide/agent-query-cli-guide.md` (with ready-to-install Global Skill `SKILL.md` template), and updated `TODO.md` (recording CLI + Global Skill decision and adding Hybrid GraphRAG + optional MCP wrapper to long-term ideas).
  - **Evidence:** `npm run typecheck`, `npm test` (18/18 passed), `npm run index`, `npm run build`, and live CLI smoke runs (`overview`, `search`, `subgraph`, `path`) all exited 0.
  - **Review focus:** Confirm the CLI subcommand ergonomics and test triggering the installed `nexus-query` Global Skill (`~/.gemini/config/skills/nexus-query/SKILL.md`) from another workspace.

- [ ] T-018 Document `review` status (`fresh` | `reviewed`) across schema, indexer, local API, Query CLI, and Reader UI
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Added `DocReviewStatus = 'fresh' | 'reviewed'` (`app/server/types.ts`, defaulting to `fresh` when omitted), surgical frontmatter writer `updateDocumentReviewStatus` (`app/server/markdown.ts`), indexer parsing & validation (`app/server/indexer.ts`), `PATCH /api/docs/:docId/review` (`app/server/apiPlugin.ts` + `app/src/api.ts`), Query Engine exposure (`app/server/query.ts`), one-click review toggle pill in `DocumentReader.tsx`, `All` / `Fresh` sidebar filter + fresh dot indicator in `Sidebar.tsx`, bilingual `i18n.ts` copy, Vitest regression tests (`markdown.test.ts`, `indexer.test.ts`), and updated `docs/specs/data-schema-spec.md`, `README.md`, and `docs/workflows/create-note-workflow.md`.
  - **Evidence:** `npm run typecheck`, `npm test`, `npm run index`, and `npm run build` all exited 0.
  - **Review focus:** Test the one-click `Fresh` / `Reviewed` pill and sidebar `Fresh` filter in `http://localhost:4321` and verify clean Git diffs when toggling review state on `index.md`.

- [ ] T-019 Composable Integration Slot & Mentorion Capability Discovery (`GET /api/capabilities` + Locked/Unlocked UI)
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Added `resolveMentorionConfig` (`app/server/config.ts`, `.env.example`), short-timeout health probe (`app/server/integrations/mentorion.ts`, `/health` with `/` fallback), `GET /api/capabilities` and `/api/integrations/mentorion/*` proxy (`app/server/apiPlugin.ts`, `app/vite.config.ts`), startup parallel probe + window-focus hot-unlock (`app/src/App.tsx`), 3-state Sidebar nav (`hidden` / `locked` / `unlocked`), Settings → Integrations status & retry row (`SettingsModal.tsx`), lazy-loaded `MentorionView.tsx`, Vitest suites (`config.test.ts`, `capabilities.test.ts`), and updated `docs/design/composable-suite-design.md`.
  - **Evidence:** `npm run typecheck`, `npm test`, `npm run index`, and `npm run build` (confirming `MentorionView` code-splits into its own async chunk) all exited 0.
  - **Review focus:** Test setting `MENTORION_API_URL=http://localhost:8000` in `app/.env.local` both with Mentorion stopped (locked state + retry) and running (hot-unlock into Review Hub).

- [ ] T-020 Concept Hover-Cards, Section Deep-Linking & Transclusion, Raw Inbox, Scoped Filtering + Multi-Vault Switcher, and Ask Vault Side-Panel
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] **Hover-Cards & Section Granularity**: Added `extractDocumentSections` + `slugifyHeading` (`app/server/markdown.ts`), `[[doc#heading]]` scroll-and-pulse deep-linking, `![[doc#heading]]` live read-only transclusion with recursion guard, and inline `[[concept.*]]` hover-cards (`DocumentReader.tsx`).
    - [x] **`raw/` Inbox & Provenance**: Indexed `raw/` files with compilation status (`pending` | `compiled`) via `extractRawSourceRefs` (`indexer.ts`), added `/api/raw/*` stream/upload/delete routes (`apiPlugin.ts`), `RawInboxView.tsx` drag-and-drop UI + Sidebar nav, and clickable `raw/...` provenance links in Reader.
    - [x] **Scoped Filtering & Multi-Vault Switcher**: Added `category` scoping and `searchSections` BM25 to `query.ts` & `cli-query.ts` (`--category`, `sections`), category scope pills/select in `CommandPalette.tsx` & `KnowledgeGraph.tsx`, and runtime vault switching (`resolveVaultOptions`, `saveCustomVault`, `GET /api/vaults`, `POST /api/vaults/switch`, `SettingsModal.tsx`).
    - [x] **In-Reader Ask Vault Side-Panel**: Added `app/server/ask.ts` (`askNexusVault`, `listOllamaModels`), `/api/ask` & `/api/ask/models`, and 4th `Ask` tab in `RightPanel.tsx` (`AskPanel.tsx`) with `This Note` / `Category` / `Full Vault` scope, Offline Retrieval / Ollama / OpenAI-compatible modes, and clickable section & concept citations.
  - **Evidence:** `npm run typecheck`, `npm test` (7 files, 34/34 tests passing including new `features.test.ts`), `npm run index`, and `npm run build` all exited 0.
  - **Review focus:** Test hover-cards, `[[doc#heading]]` / `![[doc#heading]]`, dropping a file into `Raw Inbox`, switching vaults in Settings, and asking a question in the `Ask` tab on `http://localhost:4321`.

- [ ] T-021 Highlight-to-Ask Multi-Cite Queue & Self-Organized LLM Chat History (`app/`)
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Added an `Ask` action beside `Comment` in the Reader text-selection popover (`DocumentReader.tsx`) with an inline `Cite & Ask` composer; accumulated multiple `cite - ask` pairs in a pending queue above the Ask input (`App.tsx`, `RightPanel.tsx`, `AskPanel.tsx`) with inline editable questions and per-cite removal; structured `citedItems` + `formatUserAskMessage` in `app/server/ask.ts` and `app/server/apiPlugin.ts`; lifted Ask chat messages into `App.tsx` and added Clear Chat History plus per-turn/per-reply removal buttons so users directly control the conversation history sent to Ollama / OpenAI-compatible LLM APIs; added Vitest coverage in `features.test.ts`.
  - **Evidence:** `cd app && npm run typecheck && npm test && npm run index && npm run build` all exited 0 (7 test files, 35/35 tests passing).
  - **Review focus:** Highlight multiple passages in the Reader, add `cite - ask` items, send them together, and verify removing individual turns or clearing history updates the LLM context cleanly.

- [ ] T-022 Knowledge Graph Weighted Streaming Edge Pruning & Ask History Discoverability (`app/`, `docs/specs/graph-pruning-spec.md`)
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Implemented `pruneRedundantGraphEdges` in `app/server/graphPruning.ts` wired into `app/server/indexer.ts` (strong relation weight `1.0`, weak `1.5`, threshold `2.0`, max `6` concept anchors / `12` total edges per doc, preserving SSOT untouched and marking pruned edges `redundant: true`); added `Backbone (N pruned)` / `All Edges` toggle in `KnowledgeGraph.tsx`; wrote architecture doc `docs/specs/graph-pruning-spec.md` and unit tests `app/server/__tests__/graphPruning.test.ts`; made AskPanel's Clear History button always visible (disabled when empty) and message remove `×` buttons subtly visible (`opacity: 0.45`).
  - **Evidence:** `cd app && npm run typecheck && npm test && npm run index && npm run build` all exited 0 (8 test files, 38/38 tests passing; 41 of 78 `doc → concept` edges pruned cleanly on `Nexus-Vault`).
  - **Review focus:** Open Knowledge Graph in the Reader to inspect the Pruned Backbone vs. All Edges toggle, and verify the Clear History + per-turn `×` buttons in the Ask tab.

- [ ] T-023 Agent annotation inventory & comment cleanup CLI
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] Added agent CLI text inventory and safe cleanup for empty or fully resolved comment sidecars; JSON inventory remains available (see `docs/agents/workflows.md`).
  - **Evidence:** Not recorded.
  - **Review focus:** Run `npm run query -- cleanup-comments --dry-run` on the vault and confirm only empty or fully resolved `comments.json` files are listed.
