# Tarot Prediction review: www.mybhagya.in/tarot

**Date:** 8 December 2026
**Method:** walked the live page as a signed-out visitor in Microsoft Edge at 1440px and 390px, and checked causes in the source. The result and server-error screens were previewed with made-up sample text served inside the test browser; nothing was sent to the server.

## Verdict: 6/10

Good content and an attractive deck, with honest explanations. The journey between steps is broken by a scrolling bug, mostly felt on phones.

## Fix first

| # | Problem | What the visitor sees | Fix |
|---|---|---|---|
| T1 | **New steps keep the old scroll position.** | Life-area screen opens on its last tiles, heading hidden. On a phone, Karma Mirror opens on the **footer**. Card slots, reveal, error and result screens are also cut off at the top. | Scroll to top whenever the step changes (`TarotExperience.tsx`, on `phase`). |
| T2 | **Phone card picking needs long scrolling.** | Five full-size empty slots are stacked above the deck; the deck starts about 1,570px down on an 844px screen. A picked card lands in a slot that is off screen. The deck is shrunk to 42% and its edges are cut off, with only thin slivers to tap. | Small slots in a row, deck on the same screen. |
| T3 | **Life-area card art is missing.** | Every card shows the plain line drawing. `/images/tarot/cards/<area>/NN.png` is not on the server or in the repo. | Upload the art, or remove the image lookup. |
| T4 | **Keyboard and screen-reader users cannot use Tarot Bhagya.** | None of the 7 life-area tiles can be focused. | Make each tile a button. |
| T5 | **Wrong instruction while picking.** | "Tap each card for its meaning", but tapping selects the card, permanently. On phones the line is also clipped at both edges. | "Tap 5 cards to choose them." |

## Should fix

| # | Problem |
|---|---|
| T6 | Sign-in is only asked after choosing and about 15 seconds of reveal animation. Nothing on the first screen mentions sign-in, price or a daily limit. |
| T7 | A chosen card cannot be un-chosen. The only way is Shuffle, which clears all picks without warning and locks for 6 to 7 seconds. |
| T8 | The browser or phone Back button leaves the tarot page instead of going back one step. The on-page BACK button works. |
| T9 | The FAQ says you can "reflect on a question you have in mind", but there is nowhere to type one. |
| T10 | "Your answers are within" is unreadable (dark text on a dark band). |

## What works

- Landing page explains the two readings clearly, with a comparison table. Loaded in about 2 seconds or less.
- No console errors or failed requests seen; no sideways page scroll.
- Explanation is honest: random draw, 22 Major Arcana, upright only, text written by a language model, not a prediction.
- Same card cannot be picked twice; the counter is correct.
- Cards can be picked with the keyboard.
- Signed out: a clear sign-in box appears. After closing it the cards are kept and "Try again" reopens it.
- Server failure (simulated): plain message, cards kept, retry offered, no invented reading.
- Result layout (sample text) is well organised, and tapping a card opens its meaning.
- Hindi: the landing page and explanation are translated. Product names and the "NEW • ADVANCED" badge stay in English.

## Not tested

- A real reading: its quality, language, speed, cost and daily limit.
- Sign-in, sign-up and Google login from the box, and whether cards survive them.
- Saved readings, the follow-up "Need More Guidance?" chat.
- Audio playback, Karma Mirror's result screen, languages other than English and Hindi.
- Safari, Firefox and physical phones.
