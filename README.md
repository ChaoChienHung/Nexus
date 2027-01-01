# Nexus

A local-first personal knowledge base managed in a Git repository, combining Markdown (`.md`) knowledge documents (per-document bundles with `comments.json` and local assets), structured JSON (`.json`) Ontology metadata, a `localhost` TypeScript/React Reader with direct editing, sentence-level comments, and notes/marginalia, plus a concept-centric Knowledge Graph.

## Why "Nexus"?

- **A living web of connections:** *Nexus* means a central point of connection and network — a natural fit for a personal knowledge base designed to grow continuously and link ideas through an Ontology and Knowledge Graph.
- **The knowledge home base:** Like the *Nexus* in *League of Legends* — the vital core stronghold at the heart of a team's base — this repository serves as the central headquarters for accumulated thinking, concepts, and notes.

## About

Nexus organizes personal knowledge around **two connected layers** — all stored as plain text in Git, with the Reader and Knowledge Graph generated automatically from them:

```text
  [ Documents (Notes) ] ── explains / mentions ──▶ [ Ontology Concepts ] ◀──▶ [ Other Concepts ]
           │  ▲                                     (canonical terms,          (is a, depends on,
           └──┘ links to / backlinks                 bilingual contexts)        contrasts with, ...)
```

- **Ontology Concepts** (`knowledge/data/ontology/concepts.json`) act as the semantic backbone: each concept is a canonical node with bilingual labels, aliases, definitions, and directional relations to other concepts.
- **Documents / Wiki (`knowledge/wiki/**/index.md`)** are deep-dive write-ups stored in depth-agnostic folders. Together with `concepts.json`, they form the compiled Single Source of Truth (SSOT) for Nexus: each document connects to the Concepts it explains or mentions, links to related documents (with backlinks computed automatically), and keeps any external links or citations inline as portable Markdown.
- **Compiled Knowledge Graph (Zero Manual Graph Editing)**: You only maintain plain-text `.md` and `.json` files — the Indexer automatically compiles the entire Knowledge Graph from them:
  - `index.md` frontmatter `concepts` → `Document → Concept` (`explains`)
  - `index.md` inline `[[concept.*]]` → `Document ··· Concept` (`mentions`)
  - `index.md` frontmatter `related_docs` & inline `[[doc.*]]` → `Document ↔ Document` (`links_to` + automatic backlinks)
  - `concepts.json` `relations[]` → `Concept ↔ Concept` (hierarchy, causal, contrast, and associative edges)

- **Automatic Sync & Ranking**: Whenever you add or edit a note (in your IDE or directly in the local Reader), the Indexer automatically rebuilds tags, backlinks, Knowledge Graph, and **BM25-ranked Top 3 Related Documents** for every concept.

## Features

- **Plain-Text, Git-First Knowledge Bundles**: Every document lives in a depth-agnostic folder (`index.md`, optional `comments.json`, and local assets) that stays 100% readable and editable in any Markdown editor without lock-in.
- **Direct In-Reader Editing & Marginalia**: Edit full Markdown directly in the `localhost` Reader (`Cmd+S` writes straight to `index.md`), jot down thoughts in the dedicated `備註` panel that surgically updates only `## 備註`, or one-click **Copy / Download Markdown** from the note sidebar.
- **Quick Notes (`Cmd+.` / `Ctrl+.`)**: Capture ideas that do not belong to a document yet in a popup over the current view, with Markdown, LaTeX, `[[doc.*]]` / `[[concept.*]]` links, pinning, and drafts that survive closing it. Each note is one Markdown file in the active vault.
- **Sentence-Level Comments**: Highlight any sentence in a document to attach a comment saved to `comments.json`, with two-way jump & highlight between comments and their cited sentences.
- **Logic Chain**: Keep a note's reasoning as numbered steps in its frontmatter. It stays out of the article and appears in the side panel under the local graph, where it can be added and edited.
- **Ontology & Terminology Inspector**: Maintain canonical concepts (`concepts.json`) with multilingual labels, aliases, definitions, and semantic relations, inspectable via the scalable document-terms sidebar or the editorial Terminology directory (with BM25 Top 3 related documents).
- **Note Library & Tags**: Find notes by text, domain tags and review state, sorted by date or title. The sidebar keeps the 8 most recently read notes, and tags in an article open the library filtered.
- **Interactive Knowledge Graph**: See what connects to **one note** (and move from node to node with "Center on this") or to **one tag**, with color/stroke/arrow-coded relation styles, floating legend, pan, zoom, drag, click-empty/Esc deselect, and `Related Documents` navigation.
- **Settings & Bilingual UI (`繁體中文` / `English`)**: Switch theme (Editorial Minimal Light / Dark) and unified language pack (controlling UI, Concept labels/definitions, and Knowledge Graph relations while keeping each article in its original language).
- **Instant Global Search (`Cmd+K`)**: Fuzzy-search across all documents (at any folder depth) and terminology from anywhere in the app.
- **Review Tracking & Composable Mentorion Integration**: Track personal review progress per note (`review: fresh | reviewed`) with one-click toggling and library filtering; optionally compose with a running [Mentorion](../Mentorion) instance (auto-discovered via `~/.mentorion/runtime.json` or `MENTORION_API_URL`) for spaced repetition, active recall quizzes, and automatic sync.

## Quick start

1. Install Node.js and npm.
2. Run `cd app && npm install && npm run dev`.
3. Open `http://localhost:4321` in your browser.

The built-in sample `knowledge/` dataset loads by default; to use your own private notes instead, see [Private knowledge vault](#private-knowledge-vault).

## Terminology

- **Document (Note)**: A Markdown (`.md`) file representing a knowledge write-up or topic, linking to Ontology concepts and related notes, with optional in-Reader editing, sentence comments, and a notes/marginalia area.
- **Tag**: A domain a note belongs to (`tags`, 1–3 per note), chosen from the fixed list in `data/ontology/tags.json`. Specific ideas are Concepts, not tags.
- **Document Status**: A frontmatter maturity flag (`status`) tracking a note's lifecycle:
  - **`draft`**: Work-in-progress or private scratch notes; excluded from public/static exports.
  - **`seed`**: Early-stage idea or initial capture that will be expanded and refined over time.
  - **`evergreen`**: Mature, well-structured, concept-linked knowledge note designed to evolve and remain useful long-term.

- **Review Status**: An optional frontmatter flag (`review`, default `fresh`) tracking your personal review progress independently of document maturity:
  - **`fresh`**: Not yet reviewed or newly compiled note awaiting your read-through.
  - **`reviewed`**: Note you have already read and reviewed (toggleable with one click in the Reader).

- **Ontology Concept**: A canonical knowledge unit (`concept.<snake_case>`) with stable ID, multilingual labels, aliases, and category-anchor-first context/definition (inspired by `Ludwigia`'s ontology system). Concepts form the core semantic backbone of the Knowledge Graph.
- **Concept Kind**: An optional classification tag (`kind` in `concepts.json`) shown beside each term in the Reader to indicate what category of idea it represents:
  - **`task`**: A problem formulation or learning/reasoning objective (e.g., Clustering, Unsupervised Learning).
  - **`method`**: An algorithm, technique, or analytical approach (e.g., Representation Learning, Dimensionality Reduction).
  - **`principle`**: A foundational rule, mental model, or reasoning habit (e.g., First Principles, Reverse Engineering).
  - **`architecture`**: A structural model or system design pattern.
  - **`metric`**: A quantitative evaluation or measurement criterion.
  - **`framework`**: A cohesive conceptual system or methodology.
  - **`concept`**: Default general kind for foundational notions or phenomena (e.g., Noise) that do not fall into a narrower category above.

- **Sentence Comment & Notes Area**: Reader-created annotations (comments anchored to specific sentences, plus a document-level notes/marginalia section) persisted directly back to the repository's source files.
- **Quick Note**: A loose Markdown note in the vault's `quick-notes/` folder. It is not a Document: it has no `doc.*` ID and never appears in the document tree, search, or Knowledge Graph.
- **Knowledge Graph**: A multi-layer graph centered on Ontology Concepts and their relationships, connected to the Documents that explain and mention them.
- **Reader**: The `localhost` Node.js/TypeScript web application (with an optional read-only static build for GitHub Pages) for reading, editing, annotating, searching, and exploring the Knowledge Graph.
- **Indexer**: The automated script that scans `.md` and `.json` sources, validates Ontology mappings, and generates search and graph data for the Reader.

## Repository Map

Shared folder-level map for readers and agents. Describe directory responsibilities rather than listing every file; update only when a directory's role changes.

```text
Nexus/
├── knowledge/                 # Public demo SSOT (sample dataset only; real notes live in a private vault)
│   ├── wiki/                  # Depth-agnostic .md Document Bundles
│   ├── data/ontology/         # concepts.json: canonical Ontology concepts & relations; tags.json: domain tags
│   ├── raw/                   # Optional unorganized raw sources (AI read-only)
│   └── outputs/               # Optional AI reports & analyses
│
├── app/                       # Node.js + TypeScript (Vite + React) Reader/Editor, local read/write API,
│   │                          #   Knowledge Graph, Ontology Browser, Cmd+K search, recursive Indexer
│   ├── server/                # Indexer, ranking, graph pruning, query CLI, Ask, local API, integrations
│   ├── src/                   # React Reader UI
│   ├── .generated/            # Generated index JSON (gitignored; never edited by hand)
│   └── dist/                  # Production build bundle (gitignored)
│
├── docs/                      # specs/, workflows/, guide/, design/, tech/, agents/
│   ├── agents/                # Portable agent pack: guardrails, provenance/failure log, Evals, workflows
│   └── README.md              # docs/ classification, placement rules, and feature navigation
│
├── AGENTS.md                  # Root agent instructions and repo-wide invariants
├── HANDOFF.md                 # Blank handoff template
├── TODO.md                    # Unfinished and long-term tasks
├── REVIEW.md                  # Completed work awaiting human review
└── README.md                  # Project entry point and everyday workflow
```

## Everyday workflow

1. Edit `.md` documents or `concepts.json` (either in your IDE or directly in the `localhost` Reader).
2. Run the indexer / validation check (`cd app && npm run index`, or automatically triggered on local save in dev mode).
3. Run `cd app && npm test` when changing `app/` code.
4. Inspect the updated document, annotations, and Knowledge Graph in the Reader, and commit clean plain-text diffs to Git.

### Common commands

Run inside `app/`:

```bash
npm run dev        # Launch the localhost Reader & Editor with live local file read/write API
npm run index      # Run the recursive Indexer and validate Ontology & Document links
npm test           # Run Markdown round-trip and Indexer regression tests
npm run typecheck  # Type-check server and frontend TypeScript
npm run build      # Build the production frontend bundle
npm run query      # Agent Knowledge Graph query CLI
```

For full procedures, see `docs/workflows/` (creating a note, updating the index, updating the Knowledge Graph) via `docs/README.md`.

### Private knowledge vault

To keep this `Nexus` repo public while storing your real personal notes in a separate **Private GitHub repo** (e.g., `Nexus-Vault`, a sibling folder with `raw/`, `wiki/`, `outputs/`, and `data/ontology/concepts.json`), copy `app/.env.example` to `app/.env.local` (already gitignored) and point `NEXUS_KNOWLEDGE_DIR` at the vault (relative to `Nexus/app/` or absolute):

```env
NEXUS_KNOWLEDGE_DIR=../../Nexus-Vault
```

The Reader and Indexer then read and write the vault directly, and you commit notes inside the vault repo. Vault layout, setup commands, daily sync, and optional read-only composition with [Mentorion](../Mentorion): `docs/workflows/private-vault-setup-workflow.md`.

## Documentation ownership

This is the only full map of which file owns what; other files link here in one line instead of copying it. `docs/` internal classification lives in `docs/README.md`.

- **Project and documentation entry points**
  - `README.md`: Shared entry point (overview, quick start, terminology, repository map, everyday workflow, this map).
  - `docs/README.md`: `docs/` classification, placement rules, and feature-to-doc navigation.
  - `knowledge/README.md`: What the public sample dataset contains.

- **Agent guidance and detailed docs**
  - `AGENTS.md`: Agent essentials, repo-wide invariants, and entry points.
  - `docs/agents/`: Portable agent pack (guardrails, provenance, Evals, workflows).
  - `docs/specs/`: Exact data schema and graph pruning algorithm.
  - `docs/workflows/`: Step-by-step procedures (create a note, update the index or Knowledge Graph, private vault setup).
  - `docs/guide/`: Judgment guides (writing philosophy, agent query CLI & skill).
  - `docs/design/`: Design rationale (composable local-first suite) and confirmed product & architecture decisions.
  - `docs/tech/`: Tech stack and current implementation (ranking, indexing, anchoring).

- **Work tracking**
  - `HANDOFF.md`: Blank handoff template; with a private vault mounted, the real one lives in the vault.
  - `TODO.md`: Unfinished and long-term tasks.
  - `REVIEW.md`: Completed work awaiting human review.

## Generative AI Acknowledgment

This project was designed and built collaboratively with generative AI coding assistants:

- **Google Gemini (Antigravity)**: Core architecture, data schema, recursive Indexer, BM25 ranking engine, local read/write API, interactive Knowledge Graph, bilingual i18n system, and documentation.
- **Claude Opus 5.5**: Editorial Minimal UI/UX direction, typography, and layout refinement.

## Agent 寫作與驗證

整理單篇來源、合併筆記、撰寫 Synthesis 或依知識庫回答時，從[寫作指南](docs/guide/agent-writing-guide.md)開始。人可指定「直接」「核對」「分節」。未知能力預設核對，模型名不作門檻。長材料或曾漏掉理由時選分節。手動使用請把指南的單次提示與授權材料一起貼給模型。

驗證時先依指南的驗收模式建立隔離目錄。先查啟動收據與查找紀錄，再讀成品。負例可分別換掉收據、刪除雨天理由、把分鐘數改錯、貼回整段原文。每次只改一項，對應檢查應失敗。另用只列關鍵詞的版本做盲答對照。問句也能表達不確定，程式無法判斷反問或察覺虛構經歷，仍要逐句對來源。
