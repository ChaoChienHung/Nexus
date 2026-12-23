# Nexus Data Schema Specification

Version: `0.1`  
Status: Active baseline for Nexus v0

## 1. Directory Layout

```text
knowledge/
├── raw/                                 # Optional: unorganized raw sources (PDFs, transcripts, clippings; AI read-only)
├── wiki/                                # Compiled SSOT: depth-agnostic category tree + Document Bundles
│   └── <Category/...>/<doc-slug>/       # Any folder containing index.md is a Document Bundle
│       ├── index.md                     # Source of truth for document metadata, body, and notes area
│       ├── comments.json                # Optional sentence-level comments sidecar
│       ├── questions.json               # Optional active-recall quiz questions sidecar (shared with Mentorion)
│       └── <asset.*>                    # Local images, diagrams, or attachments
├── quick-notes/                         # Optional: loose Quick Notes, one <id>.md each (not indexed)
├── outputs/                             # Optional: AI-generated reports, analyses, and health-check logs
└── data/
    └── ontology/
        └── concepts.json                # Canonical Ontology concepts & semantic relations
```

### Depth-Agnostic Rule
- A directory under `knowledge/wiki/` is a **Document Bundle** if and only if it contains `index.md`.
- Ancestor directories without `index.md` form the **Category Tree** (arbitrary nesting depth). Use clear, professional Title Case names (e.g., `Artificial Intelligence/Machine Learning/`) because category folder names render directly in the Reader sidebar.
- Moving a Document Bundle to a shallower or deeper category folder never breaks internal links because references resolve by stable frontmatter `id` (`doc.*`), not file path.

---

## 2. Document (`index.md`)

### Frontmatter
```yaml
---
id: doc.clustering_foundations
title: Clustering Foundations
summary: How unsupervised clustering reveals latent structure without labels.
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
- `concepts` (optional): Canonical `concept.*` IDs from `concepts.json`.
- `related_docs` (optional): Canonical `doc.*` IDs.
- `status` (optional, default `seed`): `draft` documents are hidden from public/static exports.
- `review` (optional, default `fresh`): Personal review progress (`fresh` = not yet reviewed, `reviewed` = reviewed). Toggleable directly in the Reader without altering unrelated frontmatter or body lines.

### Body & Linking
- Standard GitHub-Flavored Markdown (GFM).
- External links and citations live directly in the Markdown body (e.g., inline links or a `## 參考資料` / `## References` section) so every `.md` file remains 100% self-contained in plain text.
- Supports explicit wiki-links (`[[concept.clustering]]` or `[[doc.clustering_foundations]]`) and relative asset links (`./diagram.svg`).
- Reader may also highlight terms matching Ontology `labels` / `aliases` for inline Concept Hover Cards.

### Notes / Marginalia Section
- The Reader's **Notes area** reads and writes a dedicated trailing section headed by `## 備註` (or `## Notes`).
- Saving from the Notes panel only replaces content inside that section (creating `## 備註` at the end of `index.md` if absent), preserving frontmatter and main body untouched.

---

## 2b. Logic Chains (fenced blocks in `index.md`)

A logic chain is a step-by-step argument written in the note itself; nothing is stored elsewhere. `app/server/logicChain.ts` is the only parser and writer, shared by the Indexer, the API, and the Reader.

````markdown
```logic-chain
Fact or constraint
        ↓ why the next step follows (optional)
Problem it causes
        ↓
Conclusion
```
````

- **Steps** are the lines between arrow lines and may span several lines. An **arrow line** starts with `↓`; text after it is the label of that transition. Step text is literal: Markdown, links, and LaTeX inside it are not rendered.
- **Fences**: `logic-chain` needs at least 2 steps. An unlabeled, `text`, `txt`, or `plaintext` fence also counts when it has at least 3 steps and no box-drawing characters, so older notes work unchanged. The fence must start at the beginning of a line. Inline `→` chains stay prose.
- **Index**: `documents[].logicChains[]` holds `{ index, section, steps: [{ text, via? }] }`, where `section` is the nearest `##`–`####` heading above the chain. The `nexus-query` `doc` command returns the same field.
- **Writes**: `PUT /api/docs/:docId/logic-chains` with `{ index, baseSteps, steps }` replaces one fence (relabeling it `logic-chain`); `index: null` plus an optional `section` inserts a new one at the end of that section's own text, or above `## 備註`. Other bytes stay as they are, apart from blank lines at the insertion point. If the chain no longer matches `baseSteps`, or the section is gone, the API answers 409 and writes nothing.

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

## 5. Generated Knowledge Graph Contract

Generated automatically by the Indexer (never hand-edited):

- **Nodes**:
  - `type: "concept"` (from `concepts.json`)
  - `type: "document"` (from `index.md`, excluding `status: "draft"` in static/public exports)
- **Edges**:
  - Concept → Concept: `is_a`, `part_of`, `generalizes`, `example_of`, `depends_on`, `enables`, `solves`, `used_in`, `influences`, `contrasts_with`, `relates_to`
  - Document → Concept: `explains` (frontmatter `concepts`) and `mentions` (inline links / alias hits)
  - Document → Document: `links_to` (`related_docs` or `[[doc.*]]`)
