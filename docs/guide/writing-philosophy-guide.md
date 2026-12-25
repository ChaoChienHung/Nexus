# Note-Writing Philosophy & Mindset

Nexus notes are written to be **absorbed quickly, recalled easily, and refined over time** — not to dump walls of textbook prose.

---

## Core Principles

### 1. Keep Paragraphs Short & Scannable
- Limit each paragraph to **one clear idea** (ideally 2–4 lines).
- Long, dense paragraphs create cognitive friction and make it hard to follow the thread when revisiting a note months later.
- Prefer short paragraphs, clear subheadings, and structured lists over walls of text.

### 2. Progressive Zoom-In: Abstract First, Details Second
A useful default is to move from **high-level intuition** toward the details; adapt the order to the subject:
1. **Start at the abstract level**: What problem does this solve? What is the overarching shape or big direction?
2. **Use an analogy when helpful**: Map the unfamiliar idea onto something already intuitive.
3. **Unfold into details**: Only after the mental model clicks, expand into formulas, mechanics, trade-offs, and implementation specifics.

### 3. Imperfect Analogies Are a Feature, Not a Bug
- An analogy **does not need to be 100% technically identical** to be valuable.
- Its purpose is to establish a rough, accurate-enough mental scaffold quickly so you can navigate the whole domain.
- **Just-in-time refinement**: Subtle differences and edge cases are much easier to internalize *when you actually encounter them* in practice. Learning the big direction first and calibrating the fine differences later yields much higher learning efficiency than trying to memorize every caveat upfront.

### 4. Synthesize Without Loss: Organize, Never Over-Compress (`raw/` → `wiki/`)
- **Goal: detailed, faithful synthesis** — preserve substantive information without reproducing the source wholesale.
- **Organization (統整), not lossy compression (壓縮)**: When compiling a new source from `raw/` into `wiki/`, retain **all** substantive details, knowledge points, mechanisms, numbers, formulas, examples, trade-offs, and nuances from the original material.
- **Scannable ≠ shallow**: Keeping paragraphs short (Principle 1) and leading with the big picture (Principle 2) is about *layering and readability*, never an excuse to summarize away detail. Instead of condensing dense content into vague high-level bullets, break it down into well-structured subheadings, short paragraphs, lists, or comparison tables so every detail stays intact and easy to read.
- **Split rather than shrink**: If a single `raw/` artifact is too rich for one note, split it into multiple focused Document Bundles linked via `related_docs` / `[[doc.*]]` rather than compressing everything into a superficial overview.

### 5. Follow Natural Reading Logic & Coherent Flow（符合閱讀邏輯）
- **Exhaustive AND coherent**: Completeness alone is not enough — a note must read like a well-paced explanation rather than a shuffled pile of extracted facts.
- **Causal & progressive sequencing**: Order sections so each concept prepares the ground for the next (e.g., historical motivation / problem statement → core intuition & analogy → formal specification / mathematical rules → concrete worked example or empirical results → edge cases, heuristics, and caveats).
- **Explicit transitions**: Connect sections with brief bridging sentences explaining *why* the next mechanism or rule exists (e.g., *why* a floor constant like `1.3` was introduced after observing real-world behavior), so the reader understands both *what* the rule is and *why* it took that exact form.

### 6. Make Causal Logic Chains Explicit (Constraint → Solution)
- **Applies to both notes and learning/teaching discussions**: When explaining *why* a design choice, loss function, or architecture must take a certain form, trace an unbroken 5-step causal chain rather than jumping straight to the conclusion:
  1. **Fact / Constraint**: State the hard ground truth or data constraint.
  2. **Broken Assumption**: Show which naive or implicit assumption fails under that constraint.
  3. **Conflict with Prior Method**: Expose how an existing approach contradicts the constraint or semantics.
  4. **Core Invariant**: Narrow down to what is genuinely guaranteed to hold.
  5. **Resulting Method / Conclusion**: Derive the right objective or design directly from that invariant.
- **Arrows are for explaining to the user, not for the article**: In a conversation, `->` is a good way to show the chain. In a note, write the steps as connected sentences, or draw them as an SVG figure when there are many steps or branches; if the prose is already clear, the chain does not need to be shown. What matters is zero missing logical steps. Put the note's own reasoning chain in `logic_chain` in the frontmatter, not in the article; the Reader shows it in the side panel ([format](../specs/data-schema-spec.md#2b-logic-chain-logic_chain-in-the-frontmatter)).
- **Canonical Example (Retrieval Objective)**, as it would be explained in a conversation:

```text
召回沒有真實負樣本（只有未觀察）
        ↓
「未觀察 = 不喜歡」這個假設不成立
        ↓
Pointwise BCE 要求負樣本標籤 = 0，等於假設「未觀察 = 不喜歡」
        ↓
與資料語意不一致
        ↓
我們真正確信的只有：互動過的 > 未互動過的
        ↓
所以應該用 Pairwise / Softmax 類的相對排序目標
```

---

## Recommended Note Blueprint

When writing or compiling a new note in `knowledge/wiki/` (especially from `raw/`), consider the following optional flow, using lists, tables or other formats whenever they fit the material:

1. **The Big Picture (1 short paragraph)**: What it is and why it matters.
2. **Intuition / Analogy**: A concrete, relatable analogy to anchor the mental model (even if approximate).
3. **How It Actually Works (Complete Details)**: Full, lossless breakdown of every mechanism, data point, formula, example, and step in short, digestible paragraphs, subheadings, or lists.
4. **Nuances, Caveats & Calibration**: Edge cases, trade-offs, limitations, and places where the rough analogy breaks down (both from the original source and added over time).
5. **`## 備註`**: Open questions, next topics to connect, and personal takeaways.

## Balanced source-based writing

A useful knowledge note is an independently organized explanation of its sources. It should preserve substantive knowledge without reproducing the source's wording or merely replacing a detailed source with a thin abstract. It should also give readers a coherent path through that knowledge. Use these four principles together:

1. **Reorganize in your own words.** Identify the source's problem, claims, evidence and limits, then explain their relationships in the structure most useful to the reader. Do not reproduce the source's sequence, paragraphs or tables mechanically just to increase length. Attribute claims and link the exact source; identify direct quotations and use them sparingly. Never fabricate missing steps, results or references.
2. **Preserve meaningful information.** Include the details a reader needs to understand, evaluate and apply the work: key definitions, assumptions, mechanisms, derivations, experimental setups, numerical results, baselines, examples, trade-offs and limitations. A concise overview can lead the note, but it must not replace these details. If the source leaves something unspecified or inaccessible, say so. When a source is large, organize its important detail into sections or linked notes instead of reducing it to vague statements.
3. **Make the knowledge continuous.** Each section should answer a natural next question and supply the background needed by the next one. A useful default is problem and context → intuition → mechanism and derivation → example or experiment → interpretation and limits, adjusted to the source. Explain why a formula, example, table or result matters before moving on. Distinguish source claims from your own inference and show when results rely on specific conditions. Avoid a disconnected sequence of facts or repeated tables without interpretation.
4. **Choose the form that fits the material.** A note does not need to read as a continuous article. Lists, numbered steps, short paragraphs, tables, diagrams and equations are all welcome, alone or in combination. Use lists for parallel points or procedures; introduce their context and connect items where needed so that the note still has a clear line of reasoning. Tables should define what is compared and preserve units, metrics and experimental conditions.

### Practical review

Before finishing a note, compare it with the direct source and check:

- Can a reader explain the problem, the mechanism and why the evidence supports the stated conclusion?
- Are important formulas, experimental settings, comparative results, examples and caveats retained, with citations near claims?
- Is the note expressed and structured independently, with direct quotations clearly attributed and limited?
- Does each section prepare for the next, including short explanations around lists and tables?
- Are missing, uncertain or source-inaccessible details explicitly marked, rather than guessed or hidden?
- Are the source language convention, existing `## 備註`, unresolved comments, IDs, links and references preserved?

The format and amount of detail should follow the source and the reader's task. A short source may legitimately produce a short note; do not invent facts or add filler to reach a target length. A long paper may need multiple linked sections or documents. A source note follows its direct source's language unless the owner requests otherwise; mixed-source syntheses should use a language appropriate to their readership.
