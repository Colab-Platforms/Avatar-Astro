# Inner Voice and Knowledge Base

What is built, and how a reply is produced. Written for developers and for the people who manage content.
It describes the code on branch `accuracy-kb`.

## 1. In one minute

- The **LLM writes the words**. It is not the source of facts.
- **Facts come from the app**: verses and stories from a reviewed knowledge base, chart facts and calendar facts from
  our own calculations.
- The app **sends only those facts** to the model, then **checks the reply** before showing it.
- Nothing unreviewed in the knowledge base reaches a user: only `PUBLISHED` entries are read.

## 2. Features

| Feature | Page | Model | Facts supplied by the app |
|---|---|---|---|
| AI Guru chat | `/inner-voice/chat` | Groq (`GROQ_MODEL`, normally `openai/gpt-oss-120b`) | Verses, story, calendar, birth chart (opt-in), astrology rules |
| Know Your Karma | `/inner-voice` | Groq | Today's calendar |
| Shloka | `/inner-voice/wisdom` | Groq | A fixed verse list; the model only picks an id |
| Future Life Path | `/inner-voice/future-path` | OpenRouter (`OPENROUTER_MODEL`) | Birth and today's Panchang, life path number |
| Kundali guide | Kundali page | None | Calculated chart, built-in or published wording |

## 3. AI Guru: how one reply is made

Everything happens on the server, in one request: `POST /api/inner-voice/guru/reply` (`backend/src/modules/guru/`).
The browser (`frontend/src/lib/guruChat.ts`) sends only the message, the last 14 messages, the chosen language, the
chart switch, the topic id, the profile's expertise areas and any result carried over from another feature. It never
sees the prompt.

| File | Does |
|---|---|
| `guru.route.ts` | Steps 1 to 3 and billing, then calls the service |
| `guru.service.ts` | Steps 3 to 8: verses, chart, prompt, model call, checks |
| `guru.prompt.ts` | The main instructions (`GURU_SYSTEM`), topic hints, profile emphasis |
| `guru.scripture.ts`, `shlokaCatalog.ts` | Built-in verses and stories, reference checker |
| `guru.chart.ts` | Chart facts and rules turned into instructions |
| `guru.language.ts` | Typed-language hint and the reply-language check |
| `guru.request.ts` | Checks what the browser sent; parses the model reply |

```mermaid
flowchart TD
  A[User sends a message<br/>POST /api/inner-voice/guru/reply] --> B[1. Screening]
  B -->|off topic or contact request| X[Fixed reply, no guidance]
  B -->|allowed| C[2. Daily time limit, then billing<br/>chat.guru, only if a price is switched on]
  C --> D[3. Today's calendar<br/>only if the message asks]
  D --> E[4. Knowledge search]
  E --> F[5. Birth chart and astrology rules<br/>only if the user ticked the box]
  F --> G[6. Build the prompt]
  G --> H[7. Model call to Groq]
  H --> I{8. Checks}
  I -->|pass| J[Reply shown]
  I -->|fail| K[Error shown, reason counted]
```

### Step 1: screening

Code: `backend/src/utils/chatScreening.ts`.

- Bare greetings and short acknowledgements are allowed without a model call.
- Otherwise a Groq classifier labels the message `ON_TOPIC`, `OFF_TOPIC`, `IDENTITY_PROBE` or `PERSONAL_CONTACT`.
- A first-person worry (career, exams, love, stress and similar) is allowed even if the classifier says off topic.
- Identity and contact requests get a fixed reply and are recorded for the team.
- If the classifier is unavailable, simple English and Hinglish rules catch contact and identity requests.

### Step 2: daily time limit

Only for users without credits: five minutes a day (India time), set in `backend/src/config/dailyChatLimit.ts`
(`DAILY_CHAT_SECONDS` changes the length, `DAILY_CHAT_TIMER=off` removes it on a developer machine,
and outside production AI Guru then asks for no credits either). A user whose wallet
covers one message has no time limit and is billed the `chat.guru` price per reply; a reply on the free timer is not charged.

### Step 3: calendar

Fetched only when the message mentions tithi, nakshatra, Panchang, a festival, an auspicious time and similar. It is
calculated by our own service. Otherwise the model is told not to mention any calendar fact.

### Step 4: knowledge search (retrieval)

Code: `frontend/src/lib/knowledge.ts`, `backend/src/modules/knowledge/{knowledge.service,search,embeddings,themes}.ts`.

Only the **latest message** is searched. Only **published** entries are read. Two methods are combined:

1. **By theme.** The message is matched to themes (work, anxiety, fear, grief, money, relationship and others) using
   English, Hinglish and Hindi cue words. Entries with those themes score higher.
2. **By meaning** (when `KB_EMBEDDINGS=on`). The message is turned into a list of numbers (a vector) by
   `qwen/qwen3-embedding-8b` through OpenRouter, and compared with the vector of each published entry (cosine similarity).
   Entries below `KB_MIN_SIMILARITY` (0.38) are ignored.

Meaning is the main method: passages need no themes to be found. A shared theme only lifts a passage that is already
close in meaning (+0.02). Without embeddings, a passage with no themes cannot be found.

Order of results: astrology rules matching the user's chart facts, then entries close in meaning. Themes alone are used
only when nothing is close enough (closest first), or for entries that have no vector yet. One source supplies at most 3
entries, so a large book cannot crowd out the others. If nothing fits, nothing is returned. If the embedding call fails or takes over 4 seconds, theme search is used alone.

The Guru takes up to **3 Bhagavad Gita verses and 1 story**. If the knowledge base returns none, or cannot be reached,
the small built-in list in `frontend/src/lib/guruScripture.ts` is used instead.

Vectors are stored in an ordinary array column (`kb_entries.embedding`) and compared in the server. No vector database
is used; that is enough for a few thousand entries. Published entries are cached for 60 seconds.

The model and cutoff were chosen on 16 sample questions against the 701 Gita verses, with no labels: a fitting verse
was in the top 3 for 12 of them (2 with `baai/bge-m3`). Fitting verses scored about 0.42 to 0.55, unrelated requests
under 0.37. The sample is small and the expected verses were picked by hand: measure again when content or model changes.

### Step 5: birth chart (only with "Use my birth chart")

Code: `backend/src/modules/gemstone/chart.guru.ts`, `frontend/src/lib/guruChart.ts`.

- The box is off by default.
- The server calculates the chart from the **saved profile**. Birth date, time and place are not put in the prompt.
- Facts: Moon sign, Sun sign, birth nakshatra, and with a birth time the ascendant, Mahadasha, current Antardasha
  and next Antardasha, each with its months (for example "Mar 2028 to May 2029").
  Planet positions are added only when the message is about the chart.
- Without a birth time, uncertain items are stated as uncertain.
- Each fact has a key, for example `moon:sign:sagittarius` or `planet:saturn:house:2`. Published astrology rules with
  the same key are fetched (up to 5). A fact without a rule is stated **without any meaning**.

### Step 6: what is sent to the model

1. The base instructions (`GURU_SYSTEM` in `backend/src/modules/guru/guru.prompt.ts`).
2. A hint naming the language the message was typed in.
3. One block with: the chosen persona, the verified verses and story, the calendar rule, the chart block, the topic,
   and any result the user carried over from another feature.
4. The last 14 messages.
5. The reply-language instruction (ten languages).
6. The new message (up to 1,000 characters).

Main behaviour rules: chat like a friend texting, in 2 to 4 short lines, each shown as its own bubble; use the first
name now and then; end almost every reply with one question that keeps the conversation going; for a vague personal
worry, ask one question first. For future questions, talk about chart tendencies and the dasha periods with their
months, say once that nothing is fixed, and never give salary figures, company names, exact event dates or claims to
see cards. Quote only supplied verses; never invent calendar or chart facts; no fear; point to professional help when
needed.

### Step 7 and 8: model call and checks

The server calls Groq (`backend/src/utils/groqChat.ts`). The model returns JSON. Then:

| Check | If it fails |
|---|---|
| Reply is readable JSON with a message | Error with retry |
| Reply is in the chosen language | Asked once more, then refused |
| Every chapter and verse number was supplied | Refused |

Refused replies are counted by feature and reason only, with no message text. A refused or failed reply is not billed.
The shown reply is saved to the user's conversations (`readingSpecs.ts`).

### Worked example

Message: "I am worried about my exam results."

1. Screening: allowed.
2. Time limit: allowed.
3. Calendar: not asked.
4. Search: themes `anxiety` and `effort`, plus meaning match; for example Gita 2.47 or 2.48 if published.
5. Chart: skipped unless ticked.
6. and 7. The model receives those verses and the rules.
8. A reply that cites only a supplied verse is shown. A reply citing any other verse is refused.

## 4. Other features

Every Inner Voice feature now builds its prompt and calls the model on the server. `/api/ai/chat` is retired (410 unless
`LEGACY_AI_ROUTES=true`), and no page calls a model provider directly.

- **Know Your Karma** (`POST /api/inner-voice/karma/reply`, `backend/src/modules/innerVoice/karma.*`): today's calendar
  as background; a reply naming calendar terms, quoting scripture or in the wrong language is refused and retried once.
- **Shloka** (`POST /api/inner-voice/shloka/reply`): the model picks a verse **id** from a fixed list and writes only the
  reflection; the Sanskrit and meaning come from the list, or from the published knowledge base entry with the same id.
- **Voice consultation** (`POST /api/inner-voice/voice/reply`): screened like the Guru; language checked.
- **Future Life Path** (`POST /api/inner-voice/life-path`): Panchang and numbers calculated in code; the model writes only
  short guidance. A verse for the chosen area is shown separately.
- **Guru report** (`POST /api/inner-voice/guru/report`): summarises the conversation; no model-invented scores or dates.
  The PDF library is bundled (no CDN).
- **Daily reading** (`GET /api/inner-voice/daily`, `modules/innerVoice/daily.service.ts`): today's calculated calendar,
  one verse (a published knowledge base verse when there is one, otherwise the built-in list; it changes daily) and a focus
  from the Moon's phase. No model writes any of it. Made once per user, day and language and stored in `iv_daily_readings`.
  Shown on the Inner Voice home page.
- **Karma score and practices** (`/api/inner-voice/state...`, `modules/innerVoice/state.*`): the profile answers, the
  practices ticked each day and saved scores are stored per account (`iv_profiles`, `iv_practice_days`). The server works
  out the score from the ticked practices; only today (allowing for time zones) can be changed. Data older versions kept in
  the browser is copied up once on first visit and then removed from the browser.
- **Guru memory** (`modules/guru/guru.memory.ts`): when a new Guru chat starts, the user's own messages from chats not yet
  remembered are summarised (one short model call, 6 s limit) into at most 6 note lines, with emails and phone numbers
  masked. The notes are given to the Guru as background data in later chats. The sidebar has a switch ("Remember our
  chats", off by default), shows what is remembered, and can forget it; switching off also clears it.
- **Kundali guide**: published rules for ascendant, Moon sign and Mahadasha replace the built-in wording.

## 5. Knowledge base

### Words used

| Word | Meaning |
|---|---|
| Source | Where text comes from, such as one edition of a book. Has a licence |
| Entry | One verse, story, mantra, astrology rule or remedy |
| Key | The entry's unique internal id, for example `bg-2-47` |
| Citation | Where it is in its book, for example "Bhagavad Gita, Chapter 2, Verse 47" |
| Theme | A label saying which questions an entry helps with |
| Fact key | For astrology rules, the chart fact the rule applies to |
| Search vector | Numbers describing meaning, used to find an entry with different words or another language |

### Life of an entry

```mermaid
flowchart LR
  D[Draft] --> R[Reviewed] --> P[Published]
  P -->|any edit| D
```

**Asking by number.** A Gita verse asked for by number ("chapter 2 verse 47", "BG 18.66", "अध्याय 6 श्लोक 5") is looked up
directly and placed first, because search by meaning cannot read numbers.

**Relevance check (AI Guru only, off unless `KB_RERANK=on`).** Closeness in meaning finds a similar topic, not always an answer. The Guru takes up to
20 candidates and one extra Groq call marks each as direct, nearby or neither. Direct passages lead. If there are none, no
verse number is offered and the reply does not claim a book answers the question. If the call fails, search order is used.


- Reviewing needs a reviewer name. Publishing also needs a source licence.
- Editing returns an entry to draft and keeps the earlier wording in its history.
- Publishing creates the search vector. A verse whose Sanskrit no longer matches its checksum is held back.

### Whole books

Admin, Knowledge base, Sources: open a source that has a licence recorded.

1. Upload the book as a PDF with selectable text, plain text or HTML (scans are not read; Sanskrit from a PDF is
   left out unless you tick to keep it). Verses must start with `1.` or end with `(1)`; chapters need a heading such as
   `BOOK II` or `SECOND DISCOURSE`. The screen shows the counts and missing numbers before anything is saved.
2. **Label verses** (optional): the model adds a plain meaning, themes and situations. The source translation is kept unchanged in
   `translation`. It runs in batches and can be run again. Books can be published without it. To label a published
   book later: unpublish, label, publish again.
3. **Show 20 random entries** and compare them with the book.
4. **Publish book** with your name. Verse numbers missing from the book are listed. Search vectors are created. **Unpublish book** returns every entry to draft.

Only Gita verses are quoted with numbers. Passages from other books are named by book only. Books with three-level
numbering (such as Upanishad 1.2.3) are not split correctly yet.

### Ratings

Users rate Guru replies (`guru_feedback`). After 5 users rate a passage it moves slightly up or down in search (at most
0.03). The model is not trained. Disliked replies are listed under Refused replies; message text is kept only if the user
chose to send it.

### Admin screen (`/admin/knowledge`)

| Section | Use |
|---|---|
| Entries | Filter, edit, review, publish (one or many), see history |
| Add entry | Add one verse, story, rule, mantra or remedy |
| Sources | Add and edit sources and licences |
| Bulk import | Upload many entries from CSV or JSON; they arrive as drafts |
| Refused replies | How often model replies failed checks in the last 30 days |

### Tables

`kb_sources`, `kb_entries`, `kb_revisions`, `kb_rejections` (schema in `backend/prisma/schema/knowledge.prisma`).

### API

| Route | Who | Purpose |
|---|---|---|
| `POST /api/knowledge/search` | Signed-in user | Search published entries |
| `GET /api/knowledge/entries/:key` | Signed-in user | One published entry |
| `POST /api/knowledge/rejections` | Signed-in user | Count a refused reply |
| `/api/admin/knowledge/*` | Main admin | Sources, entries, import, status, vectors, history |
| `GET /api/inner-voice/my-chart` | Signed-in user | Own chart facts |

## 6. Content as of 5 December 2026

- Seed files hold 11 verses, 4 stories (`prisma/seeds/data/knowledge.json`) and 33 astrology rules
  (`astroRules.json`).
- On the development database, the verses and stories were published with licences marked `TEST ONLY - not verified`.
  **They must not go to production like that.**
- The 33 astrology rules were copied from the app's own Kundali wording. No author, source or reviewer is recorded.
  They are drafts.

## 7. Calculation changes

- Birth years start at 1900 everywhere.
- A note appears when a birth time is within 10 minutes of a change of tithi, nakshatra, Moon sign, yoga or karana.
- Available in code (`computePlanets`, `computeBirthChart` options); defaults unchanged:
  - true lunar node (default mean node);
  - Purnimanta months (default Amanta);
  - Raman and Krishnamurti (KP) ayanamsas, as a fixed offset from Lahiri using the Swiss Ephemeris J1900 values (default
    Lahiri);
  - the Moon seen from the birthplace (topocentric, up to about 1° from the default geocentric Moon).
- India's wartime clock (+6:30, 1942-45) is covered by tests.
- `GET /api/ready` reports whether place search is configured.

## 8. Setup

Environment (see `backend/.env.example`; never commit `.env`):

| Setting | Purpose |
|---|---|
| `GROQ_API_KEY`, `GROQ_MODEL` | Guru, Karma, Shloka, screening |
| `OPENROUTER_API_KEY` | Life Path and embeddings |
| `KB_EMBEDDINGS` | `on` to search by meaning |
| `KB_EMBEDDING_MODEL` | `qwen/qwen3-embedding-8b` |
| `KB_MIN_SIMILARITY` | `0.38` |
| `OPEN_METEO_API_KEY` | Place search in production |

From `backend/`:

```bash
npm run db:deploy          # apply migrations
npm run db:seed:knowledge  # load draft content
npm run test:knowledge
npm run test:calculations
```

Migrations `20261214120000` (book fields) and `20261214130000` (ratings) are needed for book import and ratings.
Migrations for the knowledge base: `20261204120000`, `20261205120000`, `20261206120000`. Check that all three are
applied to the database in use. Without the third, editing an entry, history and refused replies fail.
`20261211120000_add_inner_voice_state` adds the Inner Voice tables; without it the Karma page, daily reading and Guru
memory fail.

Cost: embeddings were observed at about $0.01 per million tokens. Model calls cost far more than search.

## 9. Known limits

- Guru billing uses the `chat.guru` price, which is off until an admin switches it on.
- Checks confirm verse numbers, language and the planets named against the user's chart. They do not confirm that an
  explanation is correct.
- Guru memory is off until the user switches it on. A chat is summarised only when the next new chat starts, so the chat
  in progress is never in the notes; its own last 14 messages are the only full context.
- No scholar or astrologer has reviewed the content, and every entry is still a draft until a source licence and reviewer
  are recorded.

## 10. Not built, on purpose

- **Streaming replies.** Each reply is checked (verses, chart claims, language) before it is shown; streaming would show
  text before those checks.
- **New page addresses and splitting `InnerVoiceChat.tsx`.** Renaming the pages would break saved links and gives users
  nothing; the split is a refactor for a later, separate change.
- **Life Path moved into `modules/innerVoice`.** It already runs fully on the server; moving the file changes nothing for
  users.
- **Content.** More verses, planet-in-house rules, mantras and remedies must come from a licensed source and a named
  reviewer; they are not written by the app's developers or by a model.
