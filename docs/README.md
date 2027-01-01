# Docs

This page maps `docs/` by purpose and routes each feature to its starting documents. Terminology, folder responsibilities, and what each root file owns live in the root `README.md` (Documentation ownership). This page is not a file-by-file index.

- 整理單篇來源、合併筆記、撰寫 Synthesis 或依知識庫回答及驗證啟動 → [Agent 寫作指南](guide/agent-writing-guide.md)。

## Find by task

- Before editing project docs: read the surrounding context of affected docs and the `AGENTS.md` boundaries; keep one home per fact and link elsewhere.
- After a change that affects behavior, interfaces, data, workflows, or docs: update the spec, workflow, or guide routed below for that feature, then the root `README.md` only if a folder's responsibility changed.
- Before changing a feature or subsystem: read its contract via the feature navigation below.
- For repo procedures, check `workflows/`. This repo has no `skills/` folder; the portable `nexus-query` skill template lives in [guide/agent-query-cli-guide.md](guide/agent-query-cli-guide.md).

## Feature navigation

| Feature / scope | Main folders | Start reading |
| --- | --- | --- |
| Data schema (Document Bundles, frontmatter, `comments.json`, Ontology, generated graph) | `knowledge/`, `app/server/` | [specs/data-schema-spec.md](specs/data-schema-spec.md) |
| Markdown Viewer (tables, figures, enlarged view, URLs) | `app/src/markdown-viewer/`, `app/src/documentMarkdown.ts` | [specs/data-schema-spec.md](specs/data-schema-spec.md) (Body & Linking), [tech/ranking-and-indexing.md](tech/ranking-and-indexing.md) |
| Quick Notes popup | `app/server/quickNotes.ts`, `app/src/components/QuickNotes.tsx` | [specs/data-schema-spec.md](specs/data-schema-spec.md) (3c) |
| Logic chain | `app/server/logicChain.ts`, `app/src/components/LogicChainPanel.tsx` | [specs/data-schema-spec.md](specs/data-schema-spec.md) (2b) |
| Note authoring & writing | `knowledge/wiki/` (or the private vault) | [workflows/create-note-workflow.md](workflows/create-note-workflow.md); when a private vault is mounted, also its own `docs/README.md` and writing guide |
| Indexer, ranking & BM25 retrieval | `app/server/` | [tech/ranking-and-indexing.md](tech/ranking-and-indexing.md), [workflows/updating-index-workflow.md](workflows/updating-index-workflow.md) |
| Knowledge Graph & edge pruning | `app/server/`, `app/src/components/` | [specs/graph-pruning-spec.md](specs/graph-pruning-spec.md), [workflows/updating-knowledge-graph-workflow.md](workflows/updating-knowledge-graph-workflow.md) |
| Public engine + private vault | `app/`, `knowledge/`, sibling `Nexus-Vault/` | [workflows/private-vault-setup-workflow.md](workflows/private-vault-setup-workflow.md) |
| Composable suite (Nexus + Mentorion) | `app/server/integrations/`, `app/src/` | [design/composable-suite-design.md](design/composable-suite-design.md) |
| Confirmed product & architecture decisions | all | [design/design-decisions.md](design/design-decisions.md) |
| Agent query CLI & Global Skill | `app/server/` (`query.ts`, `cli-query.ts`) | [guide/agent-query-cli-guide.md](guide/agent-query-cli-guide.md) |
| Agent engineering (guardrails, provenance, Evals, workflows) | repo root, `docs/agents/` | [agents/guardrails.md](agents/guardrails.md), [agents/provenance.md](agents/provenance.md), [agents/evals.md](agents/evals.md), [agents/workflows.md](agents/workflows.md) |

## Classification & placement rules

`docs/` is classified by the question a document answers and whether readers must follow it, never by author or audience. Only folders with content exist here.

| Folder | Answers | Binding | Examples |
| --- | --- | --- | --- |
| `specs/` | How the system works exactly: architecture, schema, data flow, behavior | Descriptive; authoritative | data schema, graph pruning algorithm |
| `rules/` | What must not regress; what to verify before delivery | Must follow | not yet used; repo-wide invariants live in `AGENTS.md` |
| `workflows/` | How to do one repo task end to end, in order | Follow the steps | creating a note, updating the index or graph, private vault setup |
| `guide/` | Knowledge for judgment: principles, impact maps, maintenance and troubleshooting notes | Apply with judgment | writing philosophy, agent query CLI |
| `templates/` | Fill-in templates used inside this repo | Optional; results still follow contracts | not yet used |
| `design/` | Why it was designed this way: principles, trade-offs, decisions, evolution | Explains; not binding | composable suite, confirmed decisions |
| `tech/` | Which technologies are used and how they are implemented now | Descriptive | tech stack, ranking, indexing & anchoring |
| `agents/` | Portable agent guardrails, Evals, workflows, failure log | Per file | the one exception folder; see below |
| `local/` | Private or machine-only notes and drafts | Not binding; ignored by Git, and committed docs never link here | — |

Placement rules:

- **Procedure vs knowledge vs condition**: a fixed end-to-end sequence goes to `workflows/`; judgment principles and impact maps go to `guide/`; conditions the result must satisfy go to `specs/` or `rules/`. Workflows and guides link to specs instead of copying schemas.
- **Spec vs rules**: definitions live only in `specs/` (one topic spec per topic). Each rule states what must not regress and links to the spec section for details.
- **Workflow vs skill**: decided by portability, not by attachments. Portable, independently triggerable tasks become skills; repo-only procedures go to `workflows/`. One procedure has one home.
- **Requirement vs origin**: the requirement lives in `rules/` or `guide/`; how it came about lives in `design/`, linked both ways.
- **Templates**: `templates/` holds this repo's own templates only. Templates distributed to other repos live in Ludwigia's Toolkit (`data/Toolkit/resources/`).
- **`agents/` exception**: it mirrors a portable template pack whose content is reusable across repos, so it stays a separate folder; each file still maps to a purpose (guardrails = rules, workflows = workflow, evals = acceptance, provenance = record). Link to `AGENTS.md` and `rules/` instead of repeating them.

## Maintenance

- Update only documents actually affected; do not maintain a file-by-file index.
- Update this page when routing or classification changes; update the root `README.md` Repository Map only when a folder's responsibility changes.
- Use kebab-case. File names carry their category suffix (`README.md` excepted): `-spec.md`, `-rules.md`, `-workflow.md`, `-guide.md`, `-templates.md`, `-design.md`; cross-topic design docs may start with `design-` instead. `tech/` has no suffix; `agents/` names follow the template pack.
