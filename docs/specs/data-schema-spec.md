# Nexus Data Schema Specification

Version: `0.1`  
Status: Active baseline for Nexus v0

## 1. Directory Layout

```text
knowledge/
├── raw/                                 # Optional: unorganized raw sources (PDFs, transcripts, clippings; AI read-only)
├── wiki/                                # Compiled SSOT: Document Bundles at any folder depth
│   └── <any/folders>/<doc-slug>/        # Any folder containing index.md is a Document Bundle
│       ├── index.md                     # Source of truth for document metadata, body, and notes area
│       ├── comments.json                # Optional sentence-level comments sidecar
│       ├── questions.json               # Optional active-recall quiz questions sidecar (shared with Mentorion)
│       └── <asset.*>                    # Local images, diagrams, or attachments
├── quick-notes/                         # Optional: loose Quick Notes, one <id>.md each (not indexed)
├── outputs/                             # Optional: AI-generated reports, analyses, and health-check logs
└── data/
    └── ontology/
        ├── concepts.json                # Canonical Ontology concepts & semantic relations
        └── tags.json                    # Optional: the allowed domain tags (section 3b)
```

### Depth-Agnostic Rule
- A directory under `knowledge/wiki/` is a **Document Bundle** if and only if it contains `index.md`.
- Folders above a bundle carry no meaning: `tags` record the domain, and nothing in Nexus reads the folder path as a category. A flat `wiki/<doc-slug>/` is fine.
- Moving a Document Bundle to another folder never breaks internal links because references resolve by stable frontmatter `id` (`doc.*`), not file path.

---

## 2. Document (`index.md`)

### Frontmatter
```yaml
---
id: doc.clustering_foundations
title: Clustering Foundations
summary: How unsupervised clustering reveals latent structure without labels.
tags:
  - machine-learning
concepts:
  - concept.clustering
  - concept.unsupervised_learning
  - concept.noise
related_docs:
  - doc.first_principles_and_reverse_engineering
status: evergreen # draft | seed | evergreen
review: reviewed # fresh | reviewed (optional, default fresh)
created: 2026-11-21
updated: 2026-11-21
---
```

- `id` (required): Stable identifier prefixed with `doc.` in `snake_case`.
- `title` (required): Human-readable title.
- `summary` (optional): 1–2 sentence overview for search results and graph previews.
- `tags` (1–3 per note): The domains the note belongs to, main one first, chosen only from `tags.json` (section 3b). Use `concepts` for specific ideas.
- `concepts` (optional): Canonical `concept.*` IDs from `concepts.json`.
- `related_docs` (optional): Canonical `doc.*` IDs.
- `status` (optional, default `seed`): `draft` documents are hidden from public/static exports.
- `review` (optional, default `fresh`): Personal review progress (`fresh` = not yet reviewed, `reviewed` = reviewed). Toggleable directly in the Reader without altering unrelated frontmatter or body lines.

### Body & Linking
- Standard GitHub-Flavored Markdown (GFM).
- External links and citations live directly in the Markdown body (e.g., inline links or a `## 參考資料` / `## References` section) so every `.md` file remains 100% self-contained in plain text.
- Supports explicit wiki-links (`[[concept.clustering]]` or `[[doc.clustering_foundations]]`) and relative asset links (`img/diagram.svg`). Keep a note's pictures in its own `img/` folder; files directly beside `index.md` still work.
- **Figures**: `![caption](./diagram.svg)`, `.png` / `.jpg` / `.gif` / `.webp`, and `![caption](./figure.html)` show as figures that open enlarged on click. A code block marked `svg preview` or `html preview` is drawn too; plain `svg` / `html` blocks show source. HTML figures run in an empty sandbox: no scripts and no network. `/api/assets` serves SVG and HTML with a sandboxing CSP.
- **Pictures side by side**: pictures on neighbouring lines, with no blank line between them, share a row; on a narrow screen they stack.
- **Quotes**: quotes separated only by blank lines are joined into one.
- **Contents**: the Reader builds a contents list from the headings, opened as a full-height sidebar from the handle at the right edge of the article.
- **Tables and URLs**: wide tables scroll on their own. A bare URL alone in a paragraph becomes a link card; inside a sentence it is shortened.
- Raw HTML in a note shows as text.
- Reader may also highlight terms matching Ontology `labels` / `aliases` for inline Concept Hover Cards.

### Notes / Marginalia Section
- The Reader's **Notes area** reads and writes a dedicated trailing section headed by `## 備註` (or `## Notes`).
- Saving from the Notes panel only replaces content inside that section (creating `## 備註` at the end of `index.md` if absent), preserving frontmatter and main body untouched.

---

## 2b. Logic Chain (`logic_chain` in the frontmatter)

A note may carry one logic chain: the step-by-step argument behind it. The Reader shows it in the side panel, not in the article.

```yaml
logic_chain: |
  1. Fact or constraint
  2. Problem with several causes
     * parallel cause or option
     * another one
  3. Conclusion
```

- **One line of argument per note.** Numbers are the order; indented `*` lines are parallel causes or options inside one step, one level deep. Describe a loop in words ("back to step 2"). If a note cannot be reduced to one line, it probably covers more than one topic; draw real networks as a diagram in the article.
- Keep the `|`: it lets steps contain colons, quotes, and formulas without YAML escaping. Text is literal; Markdown, links, and LaTeX are not rendered.
- A chain needs at least 2 steps. An indented line without `*` continues the line above it. A malformed value gives an Indexer warning and is not shown.
- **Index**: `documents[].logicChain` is `[{ text, points? }]`, empty when there is none. The `nexus-query` `doc` command returns it too.
- **Writes**: `app/server/logicChain.ts` is the only parser and writer. `PUT /api/docs/:docId/logic-chain` with `{ base, steps }` adds or replaces the chain and leaves the rest of the file as it is. `steps` are texts in which a line starting with `*` is a point. If the note's chain no longer equals `base`, or is malformed, the API answers 409 and writes nothing.

---

## 3. Sentence-Level Comments (`comments.json`)

Stored alongside `index.md` inside the Document Bundle so the Markdown body stays 100% clean.

```json
{
  "version": 1,
  "doc_id": "doc.clustering_foundations",
  "comments": [
    {
      "id": "cmt_20261121_01",
      "quote": "Clustering reveals latent group structure in unlabeled data.",
      "prefix": "Unlike supervised classification, ",
      "suffix": " It relies on a meaningful notion of distance.",
      "body": "Worth connecting this directly to Representation Learning / embeddings later.",
      "resolved": false,
      "created_at": "2026-11-21T08:45:00+08:00",
      "updated_at": "2026-11-21T08:45:00+08:00"
    }
  ]
}
```

- `quote` + `prefix` + `suffix` allow resilient re-anchoring even if surrounding paragraphs are edited.

---

## 3b. Active-Recall Questions (`questions.json`) *(Optional Read-Only Sidecar)*

Optional read-only sidecar file stored alongside `index.md` inside a Document Bundle. By default, Mentorion stores generated and managed quiz questions in its own centralized SQLite `questions` table (keeping `wiki/` clean and uncluttered), while still supporting `questions.json` as an optional curated import source:

```json
{
  "version": 1,
  "doc_id": "doc.clustering_foundations",
  "questions": [
    {
      "type": "mcq",
      "prompt": "Which learning paradigm does clustering belong to?",
      "options": ["Supervised", "Unsupervised", "Reinforcement"],
      "answer": "Unsupervised",
      "explanation": "Clustering discovers structure in unlabeled data."
    },
    {
      "type": "short_answer",
      "prompt": "Why does k-means require a distance metric?",
      "answer": "To measure similarity when assigning points to centroids.",
      "rubric": ["distance", "centroid"]
    }
  ]
}
```

- Supported `type` discriminators: `mcq` (`options` with 2+ choices, `answer` matching an option), `short_answer` (`answer`, optional `rubric`), `true_false` (`answer: boolean`), and `open` (optional `reference_points`).
- `explanation` is optional across all question types.

---

## 3c. Quick Notes (`quick-notes/<id>.md`)

Loose notes written in the Reader's Quick Notes popup. They live outside `wiki/`, so the Indexer never reads them. The folder is created with the first note.

```yaml
---
title: "Policy gradient takeaways"
pinned: true
created: 2026-12-22T14:41:51.000Z
updated: 2026-12-22T14:41:51.000Z
---

Markdown and LaTeX content.
```

- The file name without `.md` is the note's ID. The Reader generates it from the creation time; a file added by hand also works, and its name becomes the title when `title` is missing.
- Saving changes only the edited fields and the content; other frontmatter lines and line endings are kept. Pinning does not change `updated`.
- A save is refused when the file changed since editing began, or when the active vault was switched in the meantime.
- Raw HTML in a note is displayed as text.
- `Nexus/.gitignore` excludes `knowledge/quick-notes/`, so notes written while the public demo vault is active are never committed.

---

## 4. Ontology (`knowledge/data/ontology/concepts.json`)

Compatible with `Ludwigia`'s ontology schema (`concept_id`, `labels`, `aliases`, `contexts`), extended with `kind` and directional `relations` for Nexus's Knowledge Graph.

```json
{
  "version": 1,
  "concepts": [
    {
      "concept_id": "concept.clustering",
      "kind": "task",
      "labels": {
        "en": "Clustering",
        "zh-Hant": "分群",
        "zh-Hans": "聚类"
      },
      "aliases": ["clustering", "cluster analysis", "分群分析"],
      "contexts": {
        "en": "Clustering is an unsupervised learning task. It groups similar data points together to reveal hidden structure in unlabeled data.",
        "zh-Hant": "分群是一種非監督式學習任務。它把彼此相似的資料點分到同一群，用來揭露未標註資料中的潛在結構。"
      },
      "relations": [
        { "type": "is_a", "target": "concept.unsupervised_learning" },
        { "type": "contrasts_with", "target": "concept.supervised_learning" }
      ]
    }
  ]
}
```

### Rules
- `concept_id`: Stable `concept.<snake_case>` ID.
- `labels` & `contexts`: `en` and `zh-Hant` required; `zh-Hans` optional (for frictionless compatibility with `Ludwigia`).
- `contexts` style: Always state **what it is** (category anchor) first, then **what it does / its role**.
- `kind` (optional): `task` | `method` | `principle` | `architecture` | `metric` | `framework` | `concept`.
- `relations[].type`:
  - Taxonomic / structural: `is_a`, `part_of`, `generalizes`, `example_of`
  - Functional / causal: `depends_on`, `enables`, `solves`, `used_in`, `influences`
  - Associative / comparative: `contrasts_with`, `relates_to`

---

## 3b. Tag List (`data/ontology/tags.json`)

```json
{
  "version": 1,
  "tags": [
    {
      "id": "machine-learning",
      "labels": { "en": "Machine learning", "zh-Hant": "機器學習" },
      "description": "What belongs here, and what does not"
    }
  ]
}
```

- `id`: Stable kebab-case value used in note frontmatter. `labels.en` and `labels.zh-Hant` are what the Reader shows.
- The file order is the display order in the library, search and graph.
- To use a new tag, add it here first. With this file present, the Indexer warns about a note with no tags or an unknown one. A note with more than 3 tags always gives a warning.
- Without this file, the tags in use become the list and are not checked.

---

## 5. Generated Knowledge Graph Contract

Generated automatically by the Indexer (never hand-edited):

- **Nodes**:
  - `type: "concept"` (from `concepts.json`)
  - `type: "document"` (from `index.md`, excluding `status: "draft"` in static/public exports)
- **Edges**:
  - Concept → Concept: `is_a`, `part_of`, `generalizes`, `example_of`, `depends_on`, `enables`, `solves`, `used_in`, `influences`, `contrasts_with`, `relates_to`
  - Document → Concept: `explains` (frontmatter `concepts`) and `mentions` (inline links / alias hits)
  - Document → Document: `links_to` (`related_docs` or `[[doc.*]]`)
