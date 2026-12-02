# Design Decisions

Confirmed product and architecture decisions for Nexus, moved from `TODO.md` so the backlog holds only unfinished work. Exact contracts live in [../specs/data-schema-spec.md](../specs/data-schema-spec.md); the composable-suite rationale lives in [composable-suite-design.md](composable-suite-design.md).

## Confirmed decisions

- **Project & repo name:** `Nexus` (renamed from `Wikipedia`; Git initialized on `main`).
- **Runtime mode:** `localhost` web app (offline-capable, with local read/write API for editing & annotations, plus optional read-only static build for GitHub Pages).
- **Tech stack:** Node.js / TypeScript (Vite + React + lightweight local Node server/plugin).
- **Document Bundle layout (inspired by `Ludwigia/notes/`):** Each knowledge document lives in its own folder containing its `.md` file, `comments.json` (sentence-level comments), and local assets/images.
- **Reader editing & annotations:**
  - Direct in-Reader editing persisted to the document's `.md` file.
  - Notes/marginalia area persisted to a dedicated section (e.g., `## 備註` / `## Notes`) in the `.md` file.
  - Sentence-level comments stored in `comments.json` inside the document's folder (keeping `.md` body clean).
- **Knowledge Graph & Ontology:** Concept-centric Knowledge Graph backed by an Ontology system (`concept.*`, labels, aliases, contexts — compatible with `Ludwigia`), connected to `.md` knowledge documents.
- **Storage & Granularity Split (Plain-Text SSOT over Block-JSON):** Keep prose in standard `.md` (human + LLM native, clean Git diffs, zero lock-in) and structured metadata/state in sidecar `.json` (`concepts.json`, `comments.json`, regenerable `.generated/`). Achieve fine-grained reuse and anchoring via three clean tiers — **Concept** (`concepts.json`), **Section** (`##`/`###` headings), and **Sentence** (`comments.json`) — instead of proprietary block-UUID JSON storage.
- **Agent / LLM Knowledge Graph Access:** Use a shared query module (`app/server/query.ts`) + lightweight CLI (`npm run query`) + progressive-disclosure Global Skill as the primary interface (zero idle context-window tax and zero new dependencies). Defer adding a thin `stdio` MCP wrapper over `query.ts` unless shell-less clients (e.g., Claude Desktop) need direct access.
