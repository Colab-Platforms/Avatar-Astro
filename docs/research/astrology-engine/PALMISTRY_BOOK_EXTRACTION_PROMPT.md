# Additional Directive — Local Palmistry Book Library

I have provided original Palmistry reference books inside:

docs/research/astrology-engine/palmistry/books/

Use these local books as the primary source material for comprehensive Palmistry knowledge extraction.

## Requirements

1. Discover and inventory all available books.
2. Identify exact authors, editions, publication dates, languages and usage rights.
3. Create SOURCE_MANIFEST.md containing source metadata and original download URLs.
4. Inspect each book's complete table of contents.
5. Create a chapter-level extraction tracker.
6. Process the books chapter by chapter rather than attempting to load every book into a single context.
7. Use parallel research subagents where available, assigning different books or chapters to separate agents.
8. Prefer searchable text files for textual extraction and PDFs for diagrams and illustrations.
9. Extract actual traditional interpretations, conditions, exceptions, modifiers and combinations.
10. Preserve exact chapter, page and section references.
11. Convert suitable knowledge into structured deterministic rules compatible with the existing Palmistry rule engine.
12. Extract knowledge independently of current computer vision support.
13. Keep unsupported observation rules inactive.
14. Preserve Indian and Western traditional-school distinctions.
15. Record contradictory interpretations rather than silently merging them.
16. Exclude harmful medical, lifespan, death and guaranteed future predictions.
17. Generate English and Hindi interpretation templates without runtime LLM dependency.
18. Keep expert-unreviewed and rights-pending rules explicitly marked.
19. Deduplicate overlapping rules while preserving their source references.
20. Generate catalogue statistics programmatically.

## Extraction output

Store intermediate structured knowledge under:

docs/research/astrology-engine/palmistry/extracted-knowledge/

Maintain separate files or directories for:

- Heart Line.
- Head Line.
- Life Line.
- Fate Line.
- Sun Line.
- Mercury Line.
- Secondary lines.
- Hand shapes.
- Fingers and thumb.
- Mounts.
- Special signs.
- Combination rules.
- Exceptions and modifiers.
- Indian Palmistry.
- Source conflicts.
- Unsupported observations.

Adapt the final verified rules into the existing production rule-engine architecture.

Do not create a competing rule engine.

## Important boundaries

The books are development-time research resources only.

Do not introduce:

- Runtime book processing.
- Python.
- Additional production services.
- Vector databases.
- Embedding APIs.
- Dedicated RAG infrastructure.
- Runtime LLM calls for standard reports.

Do not bundle original books into the Vercel frontend or Render backend deployment.

Keep original book files out of Git.

If a PDF is unreadable, report the affected pages and attempt to locate a legitimate searchable edition. Do not invent missing text.

Continue the existing CP6A frontend integration in parallel.

Do not stop after summarizing the books. The required output is an expanded, source-grounded, executable Palmistry knowledge catalogue integrated with the existing deterministic rule engine.

Do not claim comprehensive extraction until the chapter-level tracker supports that conclusion.

All previous implementation, testing, privacy and release constraints remain applicable.
