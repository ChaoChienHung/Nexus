# Agent Knowledge Graph Query CLI & Skill Guide

To let Coding Agents or LLMs query your Nexus Knowledge Graph without scanning the entire repository, Nexus provides a progressive-disclosure query engine (`app/server/query.ts`) and CLI (`npm run query`).

## Recommended Progressive-Disclosure Workflow

1. **Orient / Search first (low token):** find notes with these commands, not by browsing `wiki/` folders.
   ```bash
   cd /Users/ludwigchao/Desktop/Ludwig/Projects/Nexus/app
   npm run query -- tags                                             # Domains with note counts
   npm run query -- list --tag guides --review fresh                 # Filter without a search term
   npm run query -- search "Ontology" --tag getting-started
   npm run query -- search "Ontology"
   npm run query -- overview
   ```
2. **Explore Concept Neighborhood or Path:**
   ```bash
   npm run query -- subgraph concept.ontology --hops 2
   npm run query -- path concept.ontology concept.evergreen_note
   ```
3. **Read only the needed Document(s):**
   ```bash
   npm run query -- doc doc.getting_started_with_nexus --comments
   ```
4. **Check Reading-Time Annotation Queue (`comments.json` + `## 備註`):**
   ```bash
   npm run query -- annotations
   ```

`list` returns each note's title, summary, tags and file path, newest first. Its filters (`--tag`, `--concept`, `--review`, `--since YYYY-MM-DD`) combine, and a repeated `--tag` or `--concept` must all match. `total` counts every match; raise `--limit` (default 50) to see the rest. `search` and `sections` also take `--tag`. An unknown tag is an error that lists the valid ones.

All commands automatically resolve `NEXUS_KNOWLEDGE_DIR` from `app/.env.local` (or `--vault <path>`), and support `--public` (exclude drafts) and `--compact` (single-line JSON).

---

## Global Skill Template (`SKILL.md`)

Save the following as `~/.gemini/config/skills/nexus-query/SKILL.md` (Antigravity's global skills folder) so any agent in any workspace can query your personal `Nexus-Vault` on demand with near-zero idle context overhead:

```markdown
---
name: nexus-query
description: Query Ludwig's personal Nexus Knowledge Graph (Ontology concepts, 1-2 hop subgraphs, semantic paths, and evergreen notes) on demand via CLI without scanning the repository.
---

# Nexus Knowledge Graph Query

Use the Nexus CLI in `/Users/ludwigchao/Desktop/Ludwig/Projects/Nexus/app` to inspect concepts, relations, and notes via progressive disclosure:

1. List the domains, then the notes in one (combine `--tag`, `--concept`, `--review fresh`, `--since YYYY-MM-DD`):
   `cd /Users/ludwigchao/Desktop/Ludwig/Projects/Nexus/app && npm run query -- tags --compact`
   `cd /Users/ludwigchao/Desktop/Ludwig/Projects/Nexus/app && npm run query -- list --tag <tag_id> --compact`
2. Search concepts & documents (add `--tag <tag_id>` to narrow):
   `cd /Users/ludwigchao/Desktop/Ludwig/Projects/Nexus/app && npm run query -- search "<query>" --compact`
3. Expand 1-2 hop concept neighborhood (includes definitions, edges, and Top 3 related doc summaries):
   `cd /Users/ludwigchao/Desktop/Ludwig/Projects/Nexus/app && npm run query -- subgraph <concept_id> --hops 1 --compact`
4. Find shortest semantic path between two concepts:
   `cd /Users/ludwigchao/Desktop/Ludwig/Projects/Nexus/app && npm run query -- path <from_id> <to_id> --compact`
5. Fetch full Markdown only for the specific document(s) needed:
   `cd /Users/ludwigchao/Desktop/Ludwig/Projects/Nexus/app && npm run query -- doc <doc_id> --comments --compact`
6. Inspect pending reading annotations (`comments.json` + `## 備註`):
   `cd /Users/ludwigchao/Desktop/Ludwig/Projects/Nexus/app && npm run query -- annotations --compact`
```
