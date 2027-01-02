# REVIEW

Completed work awaiting review. Entries use the format in `TODO.md` (Task rules); ids share one sequence with `TODO.md`. Entries written before that format did not record their original context, acceptance or promises, so those fields say `Not recorded` and each deliverable lists what was delivered.

## Awaiting review

Compare each deliverable with what was promised, then read the review focus. To accept, tick the top checkbox. To ask for changes, add a `**Feedback:**` line under the entry.

- [ ] T-009 Phone and tablet layout
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] At 960px and below, the article takes the full width, and the sidebar and right panel become drawers. Terminology, Raw Inbox, the graph and wide formulas fit phone width. Closing the right panel keeps unsaved notes and chains, on desktop too.
  - **Evidence:** Typecheck, 79 tests, index and build pass; all 122 notes in a copy of Nexus-Vault opened at 375px without widening the page; other views checked at 375px, the article also at 768px and 1440px.
  - **Review focus:** Try it on a real phone; selecting text to comment and dragging the graph by touch were not tested.

- [ ] T-012 External LLMs in Ask Vault
  - **Context:** Not recorded.
  - **Acceptance:** Not recorded.
  - **Deliverables:**
    - [x] OpenAI-compatible, Anthropic Messages, and Gemini generateContent support custom endpoint, model ID, and key; existing OpenAI settings remain usable.
  - **Evidence:** Mock provider tests, typecheck, index and build pass.
  - **Review focus:** Live provider credentials were not tested; try each provider with a real key.
