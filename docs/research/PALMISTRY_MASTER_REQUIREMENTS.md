# MyBhagya — ASTRO-CP4: Comprehensive Knowledge-Driven Palmistry Research and Implementation Architecture

I accept the completed ASTRO-CP0, ASTRO-CP1, ASTRO-CP2 and ASTRO-CP3 checkpoints.

This prompt responds directly to the decisions requested at the end of ASTRO-CP3 and defines the complete direction for Palmistry going forward.

Treat this document as the authoritative requirement for Hasta Rekha. It supersedes any conflicting previous Palmistry architecture, scope or implementation recommendations.

Do not restart completed research or implementation unnecessarily.

---

# 1. Current project status

The following checkpoints have been completed:

## ASTRO-CP1 — Production benchmark and CI foundation

Commit: 7edab2f

- Actual production TypeScript calculation benchmarks.
- Golden regression validation.
- 346/346 invariants passed.
- Swiss Ephemeris reference comparisons.
- Database-independent astrology CI.
- Swiss Ephemeris isolated from production dependencies.

## ASTRO-CP2 — AI integrity and reusable validation

Commit: 98dc828

- Removed unused AI-generated compatibility percentages.
- Removed fabricated chart interpretation fallback.
- Preserved wallet reservation release on failures.
- Added backend/src/utils/analysisResult.ts.
- Added reusable authoritative-result and AI-boundary validation.

## ASTRO-CP3 — Initial Palmistry feasibility

Commit: 7298c94

Reported findings:

- Existing MediaPipe hand-landmark detection works.
- Existing image preprocessing and quality validation work.
- Existing hand geometry, finger proportions and thumb-angle measurements are genuine.
- Existing Earth, Air, Fire and Water hand classification is implemented.
- Existing palm-line and mount overlays are template geometry, not actual detected palm creases.
- Palmistry is currently feature-flagged.
- The backend Palmistry route is not mounted.
- Current image analysis runs locally within the user's browser.
- Classical synthetic crease-extraction experiment achieved 51.7% precision and 100% recall.
- The tested approach could not reliably classify actual palm lines.
- A trained segmentation model was proposed.
- A commercially suitable annotated dataset was not identified during the research.
- Browser-first architecture was recommended.

Verify these findings against the existing repository and research documents where necessary.

Preserve all completed work.

---

# 2. My decisions regarding ASTRO-CP3

## Decision 1 — Product scope

I do not approve a hand-shape-only report as the completed Palmistry product.

I do not want Hasta Rekha to simply classify a user's hand into Earth, Air, Fire or Water and generate generic descriptions.

Hand classification, finger proportions and palm geometry are supporting features.

The primary product must analyze actual palm lines, their characteristics, combinations and traditional meanings.

The feature should provide detailed personalized traditional Palmistry readings based on the user's actual observable palm characteristics.

Do not present template lines as detected lines.

Do not draw generic line paths over a user's photograph and claim that they represent actual analysis.

Illustrative diagrams may be used separately for educational purposes, provided they are explicitly labelled.

## Decision 2 — Architecture

I approve a TypeScript-first, browser-first architecture.

MyBhagya currently uses:

- React.
- TypeScript.
- Vite.
- Express.
- Node.js.
- Prisma.
- Neon PostgreSQL.
- Vercel frontend deployment.
- Render backend deployment.

Preserve this architecture.

I do not want an additional Python service, local Python processing requirement or Python-based production workflow.

Do not introduce:

- Python runtime dependencies.
- Python inference pipelines.
- Python model-training requirements.
- FastAPI.
- Flask.
- Additional production microservices.
- Additional hosting infrastructure.

Python-based research papers or existing academic implementations may be studied as references, but they must not become dependencies of our implementation.

Prioritize JavaScript, TypeScript, WebAssembly and existing browser or Node.js capabilities.

If a technical requirement cannot be fulfilled within these constraints, report the actual blocker and available alternatives rather than silently introducing another technology stack.

## Decision 3 — Dataset and model strategy

Do not purchase a dataset or commit to custom model training yet.

The previous research did not identify a commercially suitable Palmistry-line dataset. This does not conclusively establish that no such dataset, pretrained model or alternative implementation exists.

Expand the research into:

- Existing pretrained models.
- Commercially usable model weights.
- Existing palm-line detection implementations.
- Improved classical computer vision.
- Hybrid computer vision.
- JavaScript-compatible machine learning.
- User-assisted line confirmation.
- Commercial APIs or SDKs, for comparison purposes.

Evaluate these alternatives before recommending expensive custom model development.

If a consented in-house dataset is ultimately necessary, prepare a practical collection, annotation, validation and cost plan.

Do not purchase datasets, hire external experts, use paid training infrastructure or begin collecting customer images without separate approval.

---

# 3. Actual product vision

MyBhagya's Hasta Rekha should become a comprehensive, knowledge-driven traditional Palmistry expert system.

There are numerous Palmistry books, traditional texts and educational resources describing:

- Palm lines.
- Line characteristics.
- Mounts.
- Finger characteristics.
- Hand shapes.
- Special signs.
- Combinations.
- Traditional interpretations.
- Traditional predictive methodologies.

I want this knowledge researched comprehensively and converted into structured deterministic rules.

The product must have two distinct report levels.

## Standard Palmistry report

Generated using:

- Actual palm observations.
- Deterministic measurements.
- Verified traditional knowledge.
- Individual interpretation rules.
- Combined interpretation rules.
- Documented exceptions.
- Structured report templates.

The standard report must work without any LLM calls.

It should be a genuinely useful and personalized Palmistry report, not merely a teaser for premium content.

## Premium Palmistry report

Includes the standard report plus additional AI-powered:

- Detailed personalized analysis.
- Deeper combined interpretations.
- Contextual explanations.
- Traditional career-related insights.
- Traditional relationship-related insights.
- Personality analysis.
- Traditional financial and business symbolism.
- Strengths and challenges.
- Personal growth guidance.
- Detailed summaries.
- Multilingual explanations.

AI-generated additional interpretations must be restricted to the premium feature.

AI must not be required for standard report generation.

Traditional Palmistry interpretations must be presented as traditional or cultural associations rather than scientifically established predictions.

Do not generate medical diagnoses, lifespan predictions, death dates, guaranteed wealth, guaranteed marriage outcomes or guaranteed future events.

---

# 4. Required system architecture

Design three independently testable engines.

## Engine A — Palm observation and measurement engine

Responsible for determining what is actually observable on the user's palm.

Responsibilities:

- Image validation.
- Hand detection.
- Handedness.
- Palm-facing-camera validation.
- Orientation.
- Palm segmentation.
- Hand landmarks.
- Actual palm-line detection.
- User-assisted confirmation where necessary.
- Palm-line characteristics.
- Hand geometry.
- Finger measurements.
- Accurate visual overlays.
- Observation confidence.
- Observation provenance.
- Unsupported-feature handling.

This engine must use TypeScript-compatible technology.

## Engine B — Deterministic Palmistry knowledge engine

Responsible for determining what observed characteristics traditionally mean.

Responsibilities:

- Structured traditional knowledge.
- Source-grounded interpretation rules.
- Individual feature rules.
- Combination rules.
- Exceptions and modifiers.
- Conflict resolution.
- Traditional-school distinctions.
- Source traceability.
- Localization.
- Deterministic report generation.

This engine must operate without an LLM.

## Engine C — Premium AI interpretation engine

Responsible for explaining and synthesizing the existing authoritative observations and deterministic interpretations.

Responsibilities:

- Deeper personalized analysis.
- Combined interpretation explanations.
- Contextual traditional insights.
- Readable report generation.
- Multilingual explanations.
- Reflective guidance.
- Premium summaries.

This engine must not invent or overwrite authoritative observations, measurements, traditional rules or source references.

Keep all three engines independent so that improvements to computer vision do not require rewriting the traditional knowledge engine.

---

# 5. Read existing research and source code

Before beginning, read the existing research under:

docs/research/astrology-engine/

Especially all documents under:

docs/research/astrology-engine/palmistry/

Inspect the actual current implementation, including relevant files such as:

- frontend/src/pages/PalmReading.tsx
- frontend/src/components/palm/
- frontend/src/lib/palmAnalysis/
- frontend/src/lib/palmAnalysis/engine.ts
- frontend/src/lib/palmAnalysis/handLandmarkDetector.ts
- frontend/src/lib/palmAnalysis/imagePreprocessing.ts
- frontend/src/lib/palmAnalysis/lineEstimator.ts
- frontend/src/lib/palmAnalysis/types.ts
- backend/src/utils/analysisResult.ts

Verify actual paths and implementations rather than assuming every listed file exists.

Inspect:

- Existing Palmistry frontend.
- Existing backend routes.
- Feature flags.
- Tool registration.
- Wallet integration.
- Pricing configuration.
- Existing AI providers.
- Localization.
- Report persistence.
- Image handling.
- Existing tests.

Reuse genuinely working functionality.

Discover and follow relevant installed skills, including:

- Reverse-engineer-anything.
- Deep research.
- Brainstorming.
- Software architecture.
- Computer vision research.
- Test-driven development.
- Debugging.
- Verification.

Do not claim to have used a skill without actually following its instructions.

---

# 6. Comprehensive Palmistry literature research

This must be a major independent research workstream, not a small supporting task.

Research classical books, traditional texts, legally accessible educational resources, historical publications and relevant academic literature.

Investigate sources including, but not limited to:

## Indian Palmistry traditions

- Hasta Rekha Shastra.
- Hasta Samudrika Shastra.
- Relevant Samudrika Shastra traditions.
- Documented Indian Palmistry texts.
- Traditional planetary mount interpretations.
- Traditional auspicious and inauspicious palm formations.
- Traditional Indian line classifications.
- Traditional combined interpretations.

Identify actual named texts, authors, editions and reliable translations rather than treating broad traditional labels as specific books.

## Western classical Palmistry

- Cheiro's Language of the Hand.
- Palmistry for All by Cheiro.
- The Laws of Scientific Hand Reading by William G. Benham.
- A Manual of Cheirosophy by Edward Heron-Allen.
- Other documented historical Palmistry publications.
- Other relevant classical and modern authors discovered during research.

Do not limit the research to these examples.

## Digital research sources

Investigate legitimate sources such as:

- Project Gutenberg.
- Internet Archive.
- Wikisource.
- Google Books.
- Digital libraries.
- University repositories.
- Legally accessible historical publications.
- Relevant research papers.
- Educational websites with appropriate usage rights.

Research actual source content, not merely search-result summaries.

## Source catalogue

For every relevant source, record:

- Source ID.
- Title.
- Author.
- Publication year.
- Edition.
- Original language.
- Translation.
- Traditional school.
- Source URL.
- Access date.
- Relevant chapter.
- Page or section reference.
- Copyright status.
- Commercial usage rights.
- Text extraction quality.
- Knowledge coverage.
- Contradictions with other sources.
- Suitability for deterministic rule extraction.
- Expert-review requirements.

Do not assume that a book is commercially usable merely because it is freely accessible online.

Verify the rights of specific editions, translations, illustrations and model or dataset assets separately.

Prefer commercially usable public-domain material, appropriately licensed material and original summaries of traditional concepts.

Do not reproduce proprietary competitor report content.

Do not fabricate references.

---

# 7. Comprehensive Palmistry knowledge taxonomy

Research the complete traditional Palmistry knowledge domain, even when certain features cannot yet be detected automatically.

## 7.1 Major palm lines

- Heart Line — Hriday Rekha.
- Head Line — Mastishk Rekha.
- Life Line — Jeevan Rekha.
- Fate Line — Bhagya Rekha.

Research:

- Traditional meaning.
- Starting point.
- Ending point.
- Length.
- Shape.
- Direction.
- Curvature.
- Continuity.
- Branches.
- Intersections.
- Variations.
- Combinations.
- Exceptions.

## 7.2 Secondary palm lines

- Sun Line — Surya Rekha.
- Mercury Line — Budh Rekha.
- Relationship and marriage lines.
- Travel lines.
- Intuition lines.
- Wrist lines.
- Other documented secondary lines.

## 7.3 Line characteristics

- Long and short lines.
- Straight and curved lines.
- Sloping lines.
- Apparent prominence.
- Continuous lines.
- Broken lines.
- Forks.
- Branches.
- Islands.
- Chains.
- Intersections.
- Parallel lines.
- Supporting lines.
- Joined origins.
- Separated origins.
- Termination regions.
- Relationships between multiple lines.

Distinguish observable image contrast from actual physical line depth.

## 7.4 Palm mounts and regions

- Jupiter.
- Saturn.
- Sun.
- Mercury.
- Venus.
- Moon.
- Upper Mars.
- Lower Mars.
- Plain of Mars.

Research both individual and combined traditional meanings.

Distinguish anatomical region localization from actual three-dimensional mount prominence.

## 7.5 Hand and finger characteristics

- Earth, Air, Fire and Water classifications.
- Other documented traditional hand classifications.
- Palm length and width.
- Palm proportions.
- Finger length ratios.
- Finger shapes.
- Finger spacing.
- Thumb proportions.
- Thumb angle.
- Finger and thumb combinations.
- Dominant and non-dominant hand comparison.

Do not infer hand dominance merely from left/right handedness.

## 7.6 Special signs and formations

Research documented signs including:

- Trident.
- Fish.
- Star.
- Cross.
- Triangle.
- Square.
- Island.
- Mystic Cross.
- M formation.
- Simian crease.
- Sister lines.
- Other documented auspicious or inauspicious formations.

## 7.7 Traditional predictive methodologies

Research traditional approaches concerning:

- Personality.
- Career tendencies.
- Relationships.
- Financial symbolism.
- Business tendencies.
- Creativity.
- Communication.
- Leadership.
- Personal strengths.
- Challenges.
- Spirituality.
- Personal growth.
- Traditional timing methodologies.
- Combined life interpretations.

Document their traditional context and limitations.

Do not implement guaranteed predictions, medical conclusions or lifespan estimates.

For every concept, distinguish:

1. Traditional interpretation.
2. Supporting source.
3. Required observable feature.
4. Required measurement.
5. Detection feasibility.
6. Current implementation support.
7. Applicable exceptions.
8. Traditional-school differences.
9. Expert-review status.

The knowledge base must not be artificially limited to the first supported computer vision features.

---

# 8. Deterministic Palmistry rule engine

Convert verified traditional knowledge into structured, versioned JSON or TypeScript rules.

Research and design an actual deterministic expert system.

Do not simply store generic paragraphs under hand-type categories.

## 8.1 Rule structure

Each rule should support:

- Stable rule ID.
- Rule version.
- Feature category.
- Interpretation category.
- Traditional school.
- Source ID.
- Chapter reference.
- Page or section reference.
- Required observations.
- Applicability conditions.
- Measurement thresholds where justified.
- Required observation provenance.
- Interpretation.
- Exceptions.
- Modifiers.
- Conflicting rules.
- Rule priority.
- Localization keys.
- Expert-review status.
- Limitations.

Separate source-derived traditional conditions from engineering measurement thresholds.

Do not invent numerical thresholds and falsely attribute them to classical books.

## 8.2 Individual rules

Support rules based on characteristics such as:

- Head Line length.
- Head Line curvature.
- Heart Line termination region.
- Heart Line curvature.
- Life Line curvature.
- Fate Line direction.
- Finger proportions.
- Hand shape.
- Other reliably observed characteristics.

## 8.3 Combination rules

Support rules involving multiple features.

Examples of combinations to investigate:

- Head Line and Life Line joined at origin.
- Head Line and Life Line separated at origin.
- Heart Line and Head Line combinations.
- Fate Line and Sun Line combinations.
- Palm-line and hand-shape combinations.
- Finger and palm-line combinations.
- Palm-region and line-ending combinations.
- Multiple special formations.
- Modifying or contradictory characteristics.

These are research categories, not pre-approved traditional interpretations.

Extract actual applicable meanings from verified sources.

## 8.4 Rule execution

Design deterministic logic for:

- Rule matching.
- Multiple applicable rules.
- Rule priority.
- Specific versus general rules.
- Exceptions.
- Modifiers.
- Conflicting interpretations.
- Traditional-school filtering.
- Missing observations.
- Uncertain observations.
- Unsupported characteristics.
- Duplicate interpretation prevention.
- Source traceability.
- Versioning.

Do not silently combine contradictory traditional schools.

Where sources disagree, preserve and document the disagreement.

## 8.5 Personalization requirements

Two users with the same Earth, Air, Fire or Water hand type but different palm-line characteristics must receive meaningfully different interpretations.

The report must primarily reflect actual observed characteristics and applicable rules.

Missing or unclear features must not generate fabricated interpretations.

The entire standard report must be generated without an LLM.

## 8.6 Practical proof of concept

Build an isolated TypeScript proof of concept containing:

- Structured observation schema.
- Source catalogue.
- Representative source-grounded rules.
- Individual rule matching.
- Combined rule matching.
- Exception handling.
- Conflict resolution.
- Deterministic report generation.
- Source references.
- Tests.

Demonstrate different reports for different synthetic observation profiles.

Clearly distinguish verified extracted rules from illustrative fixtures.

Prepare the rule catalogue for qualified Palmistry expert review.

Do not represent unreviewed interpretations as expert-validated.

---

# 9. Expanded palm-line detection research

Continue the previous computer vision research without unnecessarily repeating the MediaPipe landmark work.

The previous synthetic experiment demonstrated limitations of one tested classical crease-extraction approach.

It does not establish that all classical or hybrid computer vision approaches are unsuitable.

Research:

- Existing open-source palm-line detection implementations.
- Existing Palmistry-specific segmentation models.
- Principal palm-line extraction.
- Palm crease extraction.
- Anatomically constrained line tracing.
- Semantic segmentation.
- Pretrained model weights.
- Landmark-guided segmentation.
- Lightweight segmentation models.
- Classical image-processing algorithms.
- Hybrid classical and learned approaches.
- Browser-compatible computer vision implementations.

Investigate relevant methods including:

- Palm region normalization.
- Perspective correction.
- Contrast enhancement.
- Adaptive thresholding.
- Multi-scale crease extraction.
- Gabor filters.
- Ridge and valley detection.
- Frangi or similar line-enhancement filters.
- Morphological processing.
- Skeletonization.
- Contour extraction.
- Graph-based line tracing.
- Anatomical region constraints.
- Curve fitting.
- Semantic line classification.

Use anatomical constraints to identify and validate actual visible crease candidates.

Do not use anatomical priors to fabricate missing lines.

For each candidate implementation, determine:

1. Whether it detects actual palm creases.
2. Whether it distinguishes major lines from ordinary wrinkles.
3. Whether it identifies Heart, Head and Life Lines.
4. Whether it supports Fate and secondary lines.
5. Whether it returns actual masks or coordinates.
6. Whether it works with ordinary smartphone photographs.
7. Whether it is commercially usable.
8. Whether it can operate in JavaScript, TypeScript or WebAssembly.
9. Whether it requires additional infrastructure.
10. Whether its reported accuracy has been independently validated.

Distinguish CONFIRMED, OBSERVED, INFERRED and UNKNOWN findings.

Do not confuse biometric palmprint recognition with Palmistry line classification.

---

# 10. TypeScript-compatible technology research

Evaluate existing libraries and technologies including:

- Existing MediaPipe Tasks Vision.
- OpenCV.js.
- ONNX Runtime Web.
- ONNX Runtime Node.
- TensorFlow.js.
- TensorFlow.js Node.
- Canvas API.
- Web Workers.
- WebAssembly.
- WebGPU.
- Sharp.
- Suitable JavaScript image-processing libraries.
- Suitable TypeScript geometry libraries.
- Existing schema validation libraries.
- Existing browser-compatible pretrained models.

For each candidate, document:

- Actual capabilities.
- Supported algorithms.
- Browser compatibility.
- Node.js compatibility.
- Mobile compatibility.
- Commercial licence.
- Model-weight licence where applicable.
- Maintenance status.
- Bundle size.
- Model size.
- Memory consumption.
- Inference latency.
- CPU requirements.
- GPU requirements.
- Integration complexity.
- Vercel compatibility.
- Render compatibility.
- Hosting requirements.
- Operational costs.

Do not install every candidate library.

Reuse existing dependencies where appropriate.

Select libraries based on demonstrated requirements and experimental evidence.

Evaluate whether existing ONNX or TensorFlow.js models can be integrated without requiring us to train models or introduce another production service.

Do not assume that a research paper provides commercially usable pretrained weights.

Do not claim browser inference is validated until an actual candidate implementation has been benchmarked.

---

# 11. Evaluate multiple detection approaches

Compare the following approaches through practical experiments wherever possible.

## Approach A — Enhanced classical computer vision

Combine existing MediaPipe landmarks with TypeScript-compatible image processing, crease extraction, anatomical constraints and graph-based tracing.

Determine whether this can reliably identify actual major palm lines.

## Approach B — Existing pretrained segmentation models

Investigate commercially usable models that can run through ONNX Runtime Web, ONNX Runtime Node or TensorFlow.js.

Evaluate actual availability, accuracy, compatibility and performance.

## Approach C — Hybrid computer vision

Combine classical crease extraction with available learned segmentation or classification methods.

Ensure actual detected image evidence remains authoritative.

## Approach D — User-assisted line confirmation

Evaluate a guided workflow where:

- The user uploads or captures a palm photograph.
- The system validates and enhances the image.
- The system highlights actual crease candidates where possible.
- The user confirms or corrects uncertain line paths.
- The user can trace visible lines manually if automatic detection fails.
- The system measures the confirmed path.
- The deterministic rule engine generates the interpretation.

Store explicit observation provenance, such as:

- AUTOMATICALLY_DETECTED.
- USER_CONFIRMED.
- USER_TRACED.
- EXPERT_CONFIRMED.
- LOW_CONFIDENCE.
- NOT_VISIBLE.
- NOT_SUPPORTED.

Do not describe user-traced lines as automatically detected.

Build an isolated TypeScript proof of concept for this approach.

This may provide a practical fallback if fully automatic detection remains blocked.

## Approach E — Existing commercial APIs or SDKs

Research existing services for comparison.

Evaluate:

- Actual palm-line detection capabilities.
- Output structure.
- Accuracy evidence.
- Privacy.
- Pricing.
- Licensing.
- Integration requirements.

Do not purchase or integrate external services without approval.

## AI vision boundary

Do not make an LLM or paid vision API a dependency of the standard Palmistry report.

AI-generated interpretations belong to the premium feature.

Do not rely on generative AI to fabricate palm-line coordinates, physical measurements or missing characteristics.

---

# 12. Required line-analysis capabilities

The initial core product should target meaningful analysis of:

- Heart Line.
- Head Line.
- Life Line.

Research and implement Fate Line analysis wherever technically reliable.

Maintain a documented backlog for:

- Sun Line.
- Mercury Line.
- Relationship lines.
- Travel lines.
- Wrist lines.
- Special signs.
- Advanced formations.
- Palm mounts.
- Both-hand comparison.

Do not silently abandon these features.

For each supported line, investigate reliable measurement of:

- Visibility.
- Starting point.
- Ending point.
- Normalized length.
- Relative length.
- Curvature.
- Direction.
- Slope.
- Continuity.
- Breaks.
- Branches.
- Forks.
- Intersections.
- Relative anatomical position.
- Relationship with other lines.

For each characteristic, document:

- Measurement algorithm.
- Input requirements.
- Thresholds.
- Validation method.
- Supported status.
- Known limitations.

Do not claim actual physical dimensions without a reliable scale reference.

Do not claim three-dimensional mount prominence or physical line depth from an ordinary 2D image without validation.

Do not treat an undetected line as proof that the user does not have that line.

---

# 13. Real-image validation

Do not rely solely on synthetic palm images.

Use appropriately licensed or consented real photographs where available.

Evaluate:

- Different skin tones.
- Different hand sizes.
- Left and right hands.
- Lighting conditions.
- Camera quality.
- Faint creases.
- Deep visible creases.
- Ordinary wrinkles.
- Rotation.
- Mirroring.
- Partial occlusion.
- Blur.
- Multiple hands.
- Palm versus back-of-hand images.

Where suitable ground-truth annotations exist, measure:

- Per-line precision.
- Per-line recall.
- Segmentation IoU or Dice score.
- Line localization error.
- Line classification accuracy.
- False-positive rates.
- Missed-line rates.
- Retake rates.
- User-confirmation rates.
- Mobile inference latency.
- Desktop inference latency.
- Memory consumption.
- Failure rates.

Use the same held-out images when comparing candidate methods.

Do not invent confidence scores or accuracy figures.

Do not claim production readiness based solely on synthetic experiments.

If suitable real annotated images are unavailable, explicitly document the blocker.

---

# 14. Dataset and model licensing strategy

Expand the search for:

- Commercially licensed Palmistry-line datasets.
- Annotated principal palm-line datasets.
- Published segmentation masks.
- Commercially usable pretrained model weights.
- Research groups offering commercial licences.
- Open-source Palmistry projects.
- Suitable existing JavaScript-compatible models.

For every dataset and model, verify:

- Source.
- Ownership.
- Licence.
- Commercial training rights.
- Commercial inference rights.
- Model-weight redistribution rights.
- Dataset size.
- Supported labels.
- Annotation quality.
- Image capture conditions.
- Privacy requirements.
- Consent requirements.

If no suitable model or dataset is available, prepare an in-house dataset feasibility plan covering:

- Proposed pilot size and justification.
- Image capture instructions.
- Consent.
- Image diversity.
- Annotation guidelines.
- Annotation tools.
- Expert annotation review.
- Annotator disagreement.
- Participant-independent train/test splits.
- Estimated collection effort.
- Estimated annotation cost.
- TypeScript-compatible training or model-acquisition alternatives.
- Expected limitations.

Do not invent a dataset size that guarantees a particular accuracy.

Do not start custom model training or paid dataset acquisition without approval.

Do not use customer photographs for training without separate informed consent.

---

# 15. Standard Palmistry report specification

The standard report must be generated entirely using deterministic TypeScript logic and verified traditional rules.

No LLM calls.

No paid AI inference.

The report should include, where supported:

1. Palm image analysis overview.
2. Actual detected or user-confirmed palm-line overlays.
3. Individual palm-line analysis.
4. Observable line characteristics.
5. Traditional meaning of each characteristic.
6. Combined traditional interpretations.
7. Hand-shape classification.
8. Palm geometry.
9. Finger characteristics.
10. Palm regions and mounts where reliably supported.
11. Special signs where reliably supported.
12. Traditional personality-related interpretations.
13. Traditional career-related interpretations.
14. Traditional relationship-related interpretations.
15. Strengths and reflective guidance.
16. Source references.
17. Unclear or unsupported features.
18. Analysis limitations.

The standard report must be valuable independently of premium AI.

Every personalized interpretation must be traceable to an observed characteristic and a documented rule.

If a feature cannot be observed, do not generate a personalized interpretation for it.

Do not generate essentially identical reports for everyone belonging to the same hand type.

---

# 16. Premium AI report specification

Premium Palmistry should include the standard report plus additional AI-generated depth.

Potential premium sections include:

- Comprehensive combined personality analysis.
- Detailed traditional career-related insights.
- Detailed relationship-related interpretations.
- Traditional financial and business symbolism.
- Interactions between multiple palm characteristics.
- Strengths and challenges.
- Personal growth guidance.
- Contextual explanations.
- Detailed personalized summaries.
- Multilingual interpretations.

Use the existing MyBhagya AI provider infrastructure.

The AI input should contain:

- Authoritative palm observations.
- Observation provenance.
- Applicable deterministic rules.
- Individual interpretation results.
- Combined-rule results.
- Verified source metadata.
- Analysis limitations.
- Unsupported features.
- Requested language.

AI must not:

- Invent palm lines.
- Invent measurements.
- Change observation confidence.
- Invent traditional rules.
- Invent source citations.
- Interpret unsupported characteristics as detected.
- Modify authoritative standard report results.
- Generate guaranteed predictions.

Design strict structured AI input and output contracts.

Reuse backend/src/utils/analysisResult.ts where suitable.

Evaluate whether the existing AI-boundary guards provide sufficient semantic validation.

Every substantive premium interpretation must remain grounded in applicable observations and rules.

If AI fails, preserve the standard report and use the existing controlled failure and reservation-release behavior.

Do not present mock premium interpretations as genuine AI analysis.

---

# 17. RAG is not required for the initial implementation

Do not introduce a dedicated RAG framework, vector database or embedding pipeline.

The initial system should use:

- Structured Palmistry rules.
- Deterministic rule matching.
- Ordinary indexed knowledge retrieval.
- Verified source metadata.
- Direct transmission of applicable rules to the premium AI model.

The relevant knowledge is already identified by the deterministic rule engine.

There is no requirement to perform semantic retrieval across entire books for every premium report.

Do not introduce:

- Pinecone.
- Qdrant.
- Weaviate.
- LangChain.
- Embedding services.
- Additional vector-search infrastructure.
- pgvector without demonstrated need and approval.

A more advanced RAG architecture may be considered later for an open-ended Palmistry chatbot that needs to answer questions beyond the matched rules.

Document this as a possible future enhancement, not a current implementation dependency.

---

# 18. Existing infrastructure integration

Design the system within the existing MyBhagya repository.

## Frontend — React and TypeScript on Vercel

Responsibilities:

- Camera capture.
- Image upload.
- Image preview.
- Image quality validation.
- MediaPipe hand detection.
- Browser-compatible computer vision.
- Palm-line detection or confirmation.
- Line measurements.
- Accurate overlays.
- Standard report display.
- Premium report interface.
- Localization.
- Responsive behavior.

Prefer browser-local image processing wherever practical.

## Backend — Express and TypeScript on Render

Responsibilities:

- Authentication.
- Analysis validation.
- Deterministic rule execution.
- Knowledge retrieval.
- Combined interpretation logic.
- Standard report generation.
- Premium AI authorization.
- Premium AI interpretation.
- Wallet integration.
- Report persistence where required.

Do not introduce an additional backend service.

## Knowledge storage

Evaluate:

- Versioned JSON files.
- TypeScript rule modules.
- Existing PostgreSQL storage where justified.

Prefer the simplest maintainable approach initially.

Do not introduce database schema changes merely to store a small static rule catalogue.

Preserve source metadata, rule versions and review status.

## Existing code reuse

Inspect actual repository conventions and existing modules before selecting the final file structure.

Do not create duplicate validation, authentication, billing or AI-provider infrastructure.

---

# 19. Standard and premium access flow

Design the product flow as follows:

1. User submits a palm image.
2. Palm observations are generated.
3. Observations are validated.
4. Deterministic rules are matched.
5. Standard Palmistry report is generated.
6. Standard report is available without requiring AI.
7. User separately requests premium interpretation.
8. Backend validates authentication and premium authorization.
9. Existing wallet or entitlement checks are performed.
10. AI receives authoritative observations and matched rules.
11. AI generates additional premium interpretations.
12. Premium output is validated.
13. Existing authoritative billing infrastructure settles successful execution.
14. Premium output is returned.

If premium generation fails, the standard report remains available.

Do not generate premium AI content in advance and merely hide it in the frontend.

Do not rely on frontend-only premium access restrictions.

Do not decide actual pricing, free allowances or subscription policies without approval.

Do not introduce a separate payment architecture.

---

# 20. Billing integrity

Inspect the existing wallet and tool-billing implementation.

Preserve its authoritative financial behavior.

Requirements:

- No charge for rejected images.
- No charge for failed analysis.
- No charge for fabricated results.
- No charge for failed premium AI generation.
- Preserve reservation release.
- Preserve idempotency.
- Prevent duplicate charges.
- Validate premium output before successful settlement.
- Do not trust arbitrary client-submitted success claims for paid settlement.
- Keep premium authorization server-side.
- Do not modify existing prices.
- Do not activate paid Palmistry pricing without approval.

Browser-generated observations must be treated as client-provided data.

Validate their schema, bounds, provenance and internal consistency on the backend.

Do not falsely claim that schema validation proves the submitted observations genuinely originated from a photograph.

Design billing so that financial correctness does not depend on trusting the browser's claim that analysis succeeded.

Do not rewrite wallet, Razorpay, authentication or consultation architecture.

---

# 21. Privacy and security

Palm photographs may contain sensitive identifying information.

Requirements:

- Prefer browser-local processing.
- Avoid unnecessary image uploads.
- Obtain informed consent before external processing.
- Do not upload photographs to third-party AI providers without approval and appropriate consent.
- Do not expose private images publicly.
- Do not log unnecessary image data.
- Remove unnecessary metadata if images are stored.
- Use private storage if storage is required.
- Document retention and deletion behavior.
- Do not introduce biometric identity recognition.
- Do not use customer images for training without separate consent.

Use existing security infrastructure.

Do not access production Neon data during development or testing.

---

# 22. Existing implementation issues to verify

Investigate the following potential issues identified during previous discussions:

- Whether numHands:1 prevents detection of images containing multiple hands.
- Whether the current pipeline distinguishes the palm from the back of the hand.
- Whether handedness and image mirroring are correctly handled.
- Whether hand dominance is incorrectly inferred from handedness.
- Whether current line lengths originate from template geometry.
- Whether current mount strength values are presented as genuine prominence despite being geometric proxies.
- Whether current confidence values are empirically justified.
- Whether /palm-reading/check is mounted and functional.
- Whether the existing Palmistry feature flag is correctly configured.
- Whether the dormant palm.reading billing key is correctly configured.
- Whether the existing AI integrity guards prevent semantic hallucinations.
- Whether current report fields contain unsupported or fabricated measurements.

Verify each issue against actual code.

Do not assume every potential issue is a confirmed bug.

Do not silently preserve misleading output fields.

---

# 23. Revised implementation roadmap

Update the existing roadmap and task tracker.

Preserve completed ASTRO-CP0 through CP3.

## ASTRO-CP4A — Actual palm-line detection research

- Expanded competitor research.
- Existing detection implementation research.
- TypeScript-compatible computer vision experiments.
- Pretrained model investigation.
- Enhanced classical CV experiments.
- Hybrid detection experiments.
- User-assisted tracing proof of concept.
- Dataset and licensing research.
- Real-image validation where possible.

## ASTRO-CP4B — Comprehensive Palmistry literature research

- Indian Palmistry literature.
- Western classical Palmistry literature.
- Verified source catalogue.
- Copyright and licensing analysis.
- Comprehensive feature taxonomy.
- Individual traditional interpretations.
- Combined traditional interpretations.
- Exceptions.
- Traditional-school differences.
- Actual source-grounded rule extraction.

## ASTRO-CP4C — Deterministic rule engine and product architecture

- TypeScript rule-engine design.
- Structured observation schema.
- Representative source-grounded rule catalogue.
- Working deterministic report proof of concept.
- Combination rules.
- Conflict resolution.
- Standard report specification.
- Premium AI specification.
- Existing infrastructure integration.
- Privacy and billing design.
- Final architecture recommendation.

Run CP4A, CP4B and CP4C in parallel wherever dependencies permit.

Do not make literature research wait for the final palm-line detection model.

Do not make deterministic rule-engine development wait for advanced secondary-line detection.

## ASTRO-CP5A — Production palm observation engine

- Actual line detection or explicitly confirmed tracing.
- Heart, Head and Life Line analysis.
- Fate Line analysis where validated.
- Structured measurements.
- Accurate overlays.
- Confidence and provenance.
- Unsupported-feature handling.
- TypeScript-compatible implementation.

## ASTRO-CP5B — Production deterministic knowledge engine

- Versioned knowledge catalogue.
- Individual rules.
- Combined rules.
- Exceptions.
- Source traceability.
- Standard report generation.
- Localization.
- No LLM dependency.

## ASTRO-CP5C — Premium AI interpretation

- Existing AI provider integration.
- Grounded premium analysis.
- Structured input and output.
- Backend authorization.
- Existing wallet compatibility.
- Output validation.
- Failure handling.

## ASTRO-CP6 — Complete Hasta Rekha product

- Existing frontend integration.
- Mobile and desktop workflows.
- Standard and premium reports.
- Accurate overlays.
- Privacy.
- Localization.
- Billing compatibility.
- Regression testing.
- Release readiness.

## ASTRO-CP6A — Advanced Palmistry

- Improved automatic detection.
- Additional secondary lines.
- Advanced line characteristics.
- Special signs.
- Both-hand comparison.
- Additional validated measurements.

Schedule advanced improvements according to actual technical feasibility.

Do not indefinitely delay the remaining astrology roadmap for unsupported advanced features.

## ASTRO-CP7 onwards

Resume remaining planned astrology improvements after the core Palmistry product reaches release readiness.

Preserve the previous research and planned improvements for all other features.

---

# 24. Minimum core Palmistry acceptance criteria

A hand-shape-only product is not sufficient.

The core Palmistry feature must provide:

- Actual analysis of visible or explicitly user-confirmed major palm lines.
- Accurate line overlays.
- Observable line characteristics.
- Meaningful line-specific traditional interpretations.
- Combined deterministic interpretations.
- Verified source references.
- A complete standard report without LLM calls.
- Additional AI-powered premium interpretations.
- Explicit unsupported-feature handling.
- Existing TypeScript architecture.
- No additional production service.
- Correct privacy and billing behavior.

Automatic detection is preferred.

If automatic detection remains technically blocked, demonstrate a functional user-assisted alternative rather than fabricating results.

Do not release a misleading feature merely to satisfy a deadline.

---

# 25. Required research deliverables

Create or update research documents under:

docs/research/astrology-engine/palmistry/

Preserve existing documents and expand them where appropriate.

Required deliverables:

1. Updated current implementation audit.
2. Expanded competitor research.
3. Comprehensive Palmistry literature catalogue.
4. Source licensing and commercial usage matrix.
5. Indian and Western traditional-school comparison.
6. Complete Palmistry feature taxonomy.
7. Actual source-grounded extracted rules.
8. Deterministic rule-engine specification.
9. Combination-rule and conflict-resolution design.
10. Working TypeScript rule-engine proof of concept.
11. TypeScript-compatible CV library comparison.
12. Actual palm-line detection experiments.
13. User-assisted tracing proof of concept.
14. Real-image validation results where available.
15. Dataset and model licensing analysis.
16. Standard report specification.
17. Premium AI report specification.
18. Existing infrastructure integration plan.
19. Privacy and billing design.
20. Implementation and operational cost analysis.
21. Final recommended architecture.
22. Updated implementation roadmap and acceptance criteria.

Include:

- Actual source URLs.
- Relevant chapter and page references.
- Evidence classifications.
- Experimental scripts.
- Test fixtures.
- Actual experimental results.
- Known limitations.
- Remaining blockers.
- Reproducible execution commands.

Do not create unnecessary duplicate documentation.

Maintain a persistent task tracker so another coding agent can resume the work if context or usage limits are reached.

---

# 26. Execution boundaries

- Preserve completed ASTRO-CP0 through CP3 work.
- Do not repeat completed research unnecessarily.
- Do not introduce Python dependencies.
- Do not introduce Python processing or training requirements.
- Do not introduce additional production services.
- Do not introduce dedicated RAG infrastructure.
- Do not introduce paid dependencies without approval.
- Do not purchase books, datasets, models or licences.
- Do not access production Neon.
- Do not modify historical Prisma migrations.
- Do not perform destructive database operations.
- Do not rewrite wallet, Razorpay, authentication or consultation systems.
- Do not change existing pricing.
- Do not activate Palmistry publicly.
- Do not deploy or push.
- Do not fabricate benchmark results, source references or model accuracy.
- Do not expose credentials.
- Do not start unrelated astrology checkpoints.

Use existing disposable local test infrastructure where database-backed tests are necessary.

---

# 27. Execution instructions

I approve proceeding with:

- ASTRO-CP4A.
- ASTRO-CP4B.
- ASTRO-CP4C.

Run these research workstreams in parallel wherever practical.

Do not repeatedly stop to ask which research task should be prioritized.

Perform actual research, source extraction, practical experiments and isolated TypeScript proofs of concept.

Do not return another purely theoretical feasibility report when practical experiments can be performed.

At the end of CP4, provide:

1. Actual research completed.
2. Verified commercially usable Palmistry knowledge sources.
3. Actual extracted deterministic rules.
4. Comprehensive feature and knowledge coverage matrix.
5. Working TypeScript rule-engine demonstration.
6. Actual computer vision experiments.
7. Available pretrained models and their licences.
8. Real-image validation results, if available.
9. User-assisted tracing demonstration.
10. Recommended fastest reliable line-based Palmistry approach.
11. Recommended standard report architecture.
12. Recommended premium AI architecture.
13. Required libraries.
14. Existing deployment compatibility.
15. Estimated development costs.
16. Estimated operational costs.
17. Remaining technical or licensing blockers.
18. Exact implementation plan for CP5A, CP5B, CP5C and CP6.
19. Changed files.
20. Verification results.
21. Suggested commit message.

Stop after completing ASTRO-CP4A, CP4B and CP4C for architecture approval.

Do not begin production implementation until I approve the final architecture.

The final objective is a comprehensive knowledge-driven Hasta Rekha product that uses actual palm observations, deterministic traditional rules extracted from verified books and resources, and additional AI-powered premium interpretations, entirely within our existing TypeScript application and Vercel/Render deployment infrastructure.

Begin execution now.
