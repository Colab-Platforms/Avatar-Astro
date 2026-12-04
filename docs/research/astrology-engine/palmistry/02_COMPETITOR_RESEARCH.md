# 02 — Palmistry Competitor Research (ASTRO-CP3)

Public documentation, marketing, vendor claims and observable behaviour only. No auth/CAPTCHA/rate-limit
bypass. Evidence class: CONFIRMED / OBSERVED / INFERRED / UNKNOWN. Access date 2026-12-02.

> **Bottom line:** the consumer palm-reading market is dominated by **AI-vision + LLM narrative** apps that
> upload the photo to a server/vision-model and return a generated reading. Vendors *claim* line/shape/finger
> detection; **independent, verifiable line-localization accuracy is essentially never published**, and no
> palm reading has peer-reviewed predictive validity. A few **open-source research projects** do genuine
> trained palm-line segmentation. MyBhagya's existing landmark-based pipeline is already more transparent
> than most consumer apps, but its lines are templated (see `01_...`).

## Landscape (OBSERVED / INFERRED)
| Platform / type | Accepts real image | Real image analysis? | Method (as claimed/observed) | Overlay | Report basis | Evidence |
|---|---|---|---|---|---|---|
| PalmistryHD, "Palm Reader", app-store palm apps | yes | partial/unclear | "image recognition + ML"; often an **animated scan then a generic/LLM reading** | sometimes (decorative) | template + LLM | OBSERVED (store listings/reviews); INFERRED internals |
| PerfectCorp / Astrova / "AI palm" web tools | yes (upload) | yes (server vision model) | upload → **vision model + LLM** narrative | rarely precise | LLM over detected features | OBSERVED (vendor blogs) |
| AstroSage / AstroTalk palm offerings | varies | often **human astrologer** or generic content | consultation / editorial | n/a | human/editorial | INFERRED |
| ChatGPT / multimodal "palm reading" | yes | vision-LLM only | no deterministic CV; LLM describes the image | no | LLM free-text | OBSERVED |
| **Open-source research** (yeonsumia/palmistry; lakshay102/Palm-Astro) | yes | **yes — trained segmentation** | MediaPipe rectification + **U-Net/DL line segmentation** + K-means classify | yes | detected lines | **CONFIRMED (public source)** |

## Answers to the directive's competitor questions
1. **Accept real palm images?** Most consumer apps: yes (upload/camera). MyBhagya: yes (browser-local, no upload).
2. **Real image analysis?** Mixed. Vision-LLM apps "analyse" via a general model (not verifiable line geometry);
   research projects do genuine segmentation; MyBhagya does genuine landmarks + measurements but templated lines.
3. **Hand landmarks?** Research projects + MyBhagya: yes (MediaPipe). Consumer apps: usually undisclosed.
4. **Detect palm lines?** Verifiably only the **trained-segmentation** projects (heart/head/life). Vision-LLM
   apps *claim* to but provide no verifiable localization. [INFERRED for closed apps.]
5. **CV vs trained model vs human vs AI-vision?** Spectrum: human (AstroSage consult) → AI-vision+LLM (most) →
   trained segmentation (research/few). "Animated scan" is frequently **theatre**, not evidence of CV.
6. **Image overlays?** Common as decoration; **precise, detection-derived** overlays are rare outside research.
7. **Generic vs image-specific?** Many readings are effectively **generic/LLM** regardless of the actual palm.
8. **Independently verifiable features?** Only hand shape/finger ratios (geometry) are objectively checkable;
   line *interpretations* are not verifiable. No peer-reviewed predictive accuracy for any palm reading [CONFIRMED].
9. **Unclear photos?** Better apps gate on quality; many just return a reading anyway [OBSERVED].
10. **Uncertainty communication?** Weak across the board; most present confident readings with a small disclaimer.
11. **Traditional interpretation generation?** Template libraries and/or LLM narrative keyed to (claimed) features.

## Implications for MyBhagya
- The bar to beat is low on **honesty**, not on marketing. A transparent product that (a) detects hand
  shape/measurements reliably, (b) does *real* major-line detection where confidence allows, and (c) clearly
  marks what is measured vs illustrative vs interpreted, would be **more trustworthy than most competitors**.
- Reproducible, trained **U-Net line segmentation** (not classical CV, not LLM-vision) is the credible path to
  genuine heart/head/life detection — see `03_...`, `05_...`.
- Do NOT copy competitor report text or datasets. Interpretation content must be authored/sourced (`08_...`).

## Open / not done (honest)
- No automated REA browser capture of a specific competitor app was performed: consumer palm apps are mobile
  or gate uploads behind auth, and their analysis is **server-side** (client bundles would not reveal the
  model). This would be low-evidence and risks ToS/anti-bot limits. Documented rather than fabricated.
- Closed-app internal methods remain **INFERRED/UNKNOWN**; only open-source projects are CONFIRMED.
