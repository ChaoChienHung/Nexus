# Creating a New Note (Document Bundle)

Start with the [writing guide](../guide/agent-writing-guide.md) for retrieval, source coverage and the copyable prompt.

Every knowledge note in Nexus is a self-contained **Document Bundle** stored as plain text under `knowledge/wiki/`.

---

## 1. Choose a Folder Location (Depth-Agnostic)

Create a new folder under `knowledge/wiki/` and place an `index.md` inside it:

```text
knowledge/wiki/<doc-slug>/
├── index.md          # Required: frontmatter, body, and optional ## 備註
├── comments.json     # Optional: created automatically when you add sentence comments in the Reader
└── img/              # Optional: this note's pictures, referenced as img/diagram.svg
```

- Any folder containing `index.md` is treated as a **Document Bundle**.
- Extra parent folders are allowed but mean nothing to Nexus; `tags` say which domain a note belongs to.
- Moving a Document Bundle to a different folder later will **not** break internal links, because Nexus resolves links by frontmatter `id` (`doc.*`), not file path.

---

## 2. Author `index.md`

Start from this template:

```markdown
---
id: doc.<snake_case_id>
title: Human-Readable Title
summary: 1–2 sentence overview shown in search results, document header, and graph previews.
tags:
  - <tag from tags.json>
concepts:
  - concept.clustering
related_docs:
  - doc.clustering_foundations
status: seed # draft | seed | evergreen
review: fresh # fresh | reviewed (optional, default fresh)
created: 2026-11-21
updated: 2026-11-21
---

# Human-Readable Title

Write standard GitHub-Flavored Markdown (GFM).

- Link to canonical terminology inline using `[[concept.clustering]]`.
- Link to another note using `[[doc.clustering_foundations]]`.
- Embed this note's pictures with `![Diagram](img/diagram.svg)`. Put two on neighbouring lines to show them side by side.

## 備註

- Optional marginalia or follow-up ideas (can also be edited directly from the Reader's `註記` tab).
```

### Frontmatter Field Guide
- `id` *(required)*: Stable identifier prefixed with `doc.` in `snake_case` (must be unique across the repository).
- `title` *(required)*: Display title in the library, Reader, search, and Knowledge Graph.
- `summary` *(optional)*: Short overview used in the Reader callout, `Cmd+K` search, and Graph detail cards.
- `tags` *(1–3)*: Domains from `knowledge/data/ontology/tags.json`, main one first. The library and `npm run query -- list --tag` filter by them; add a new tag to that file before using it.
- `concepts` *(optional)*: Canonical `concept.*` IDs from `knowledge/data/ontology/concepts.json` that this note primarily explains.
- `related_docs` *(optional)*: Canonical `doc.*` IDs for related notes (backlinks are computed automatically).
- `status` *(optional, default `seed`)*:
  - `draft` — Private / work-in-progress; hidden from public/static exports (`--public`).
  - `seed` — Early-stage capture that will grow over time.
  - `evergreen` — Mature, well-structured, concept-linked note.
- `review` *(optional, default `fresh`)*:
  - `fresh` — Not yet reviewed.
  - `reviewed` — Already reviewed (can be toggled directly in the Reader).

---

### Writing the body
- Lead with what the note is about and why it matters, then go into details; keep each paragraph to one idea.
- Explain the source in your own words, keep the details a reader needs, and link the source.
- How you like your own notes written is personal: keep that in a guide in your private vault (e.g. `docs/guide/`), and follow it when one is mounted.

---

## 3. Add New Concepts (If Needed)

- If your note introduces a concept not yet in `knowledge/data/ontology/concepts.json`, see [updating-knowledge-graph-workflow.md](./updating-knowledge-graph-workflow.md).
- For external links or citations, write standard Markdown links directly inside `index.md` so each note remains self-contained in plain text.

---

## 4. Validate & Preview

Run the Indexer to verify frontmatter IDs and links have zero warnings:

```bash
cd app && npm run index
```

Then open (or refresh) the local Reader at `http://localhost:4321/` (`cd app && npm run dev`) to read, refine, add sentence comments, and inspect its connections in the Knowledge Graph.
