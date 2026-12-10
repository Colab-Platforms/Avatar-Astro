# MyBhagya QA report: www.mybhagya.in

**Test date:** 8 December 2026
**Method:** black-box testing of the live site in Microsoft Edge at 1440px and 390px, plus source-code checks to confirm causes. All nine book PDFs were downloaded and their opening pages read.

## Verdict

**Not ready to take money or promote.** Browsing, sign-in validation, book downloads and mantra playback work. But three paid journeys cannot be completed, the support email appears to go to another business, and there are no legal policy pages.

## 1. Blockers (fix first)

| # | Issue | Evidence | Fix |
|---|---|---|---|
| B1 | **Shop: nothing can be bought.** | "Buy" on the listing only opens the product page, which has no Buy or Add to Cart button. | Add checkout, or label the shop as a catalogue. |
| B2 | **Puja: booking does nothing.** | Desktop has no Book button. The mobile "Book" button has no click handler (`PujaDetail.tsx:452`). | Wire up booking and payment, or hide it. |
| B3 | **Chadhawa: no checkout.** | "Participate Now" only scrolls to the items and quantities can be added, but there is no pay step. The page promises Razorpay payment. "Subscribe Now" has no handler. | Same as B2. |
| B4 | **Support email is on the wrong domain.** | Contact page and account-deletion instructions use `support@mybhagya.com`. mybhagya.com is a different site, "Astrologer Mayank Sharma", with its own mail server. Customer mail and deletion requests likely reach them. | Confirm ownership. Otherwise change to your `.in` address (`Contact.tsx:49`, `DashboardPages.tsx:235`). |
| B5 | **No Privacy Policy, Terms, Refund or Shipping policy.** | `/privacy`, `/terms`, `/refund-policy` and `/disclaimer` show 404. No footer links. The site collects birth data, phone numbers and photos of palms. | Write and publish them, and link them in the footer and sign-up form. Payment gateways normally require them. |
| B6 | **Another company's name on Chadhawa pages.** | "Why Choose Tilok", "What is the Online Chadhawa Service on Tilok?", "Go to the Tilok website". | Replace the copied text. |

## 2. High priority

### Trust and legal risk
| # | Issue |
|---|---|
| H1 | Hard-coded statistics: "100K+ satisfied devotees" (Chadhawa), "50K+ viewers", "1.2K prayers offered", "24/7 Always Live". Astrologer cards on the same site show 0 chats. |
| H2 | Family Functions shows sample events (for example "Priya & Rahul Wedding") marked LIVE. "Join Live" does nothing. |
| H3 | Live status disagrees: Siddhivinayak and Tirupati are promoted under "Live" on `/avatar-live`, but their pages say offline. |
| H4 | "UNESCO heritage site" is claimed for Tirupati Balaji. It is not on the UNESCO World Heritage list. |
| H5 | Blue sapphire is sold as "GIA Certified, Untreated, Sri Lanka" at ₹4,999. Make sure a lab report exists for each stone, or remove the claim. |

### Broken features
| # | Issue |
|---|---|
| H6 | Every "Read More" on `/blog` opens a 404 (`/blog/1` and so on). |
| H7 | `/blog` shows old 2024 sample posts, while the home page shows different October 2026 articles. Clicking a home article lands on the old list. |
| H8 | Hasta Rekha (Palmistry) is promoted in the menu and home page but shows "preview is unavailable". `/solar-system` is also offline. |
| H9 | Namank accepts the name "1234@@" and a birth date in 2090, then asks the user to sign in instead of showing an error. |

## 3. Documents: Spiritual Books (9 PDFs)

All nine download successfully (0.6 to 10 MB) and are valid, unencrypted PDFs.

| Book | Pages | Finding |
|---|---|---|
| Bhagavad Gita, English | 447 | **Wrong author.** Listed as Prabhupada. The PDF is Dr. Giridhar Boray's compilation, published by Tirumala Tirupati Devasthanams (2023), "All Rights Reserved". |
| Bhagavad Gita, Hindi | 368 | **Author looks wrong.** The credits page shows Gauranga Vani Publishers (2022), "All Rights Reserved", with commentary credited to another teacher. |
| How To Read Your Astrology Chart | 24 | "© 2018 AstroStyle/Mediarology. All rights reserved." |
| The Complete Book of Scorpio | 48 | Commercial authors (The AstroTwins). No permission statement seen. |
| The Origin, Meaning & Purpose of Astrology | 164 | "© Author". |
| You and Your Birth Chart | 61 | Allows redistribution with credit. OK. |
| Valmiki Ramayana | 208 | Google-scanned public domain copy. Check Google's usage notes. |
| The Pictorial Key to the Tarot | 245 | Old work. This edition is © Global Grey 2018, so check its terms. |
| The Aryabhatiya | 294 | Very little extractable text in the opening pages. Rights not determined. |

**Action:** get written permission for the first five or remove them, and correct both Gita author names. This is a risk flag, not a legal opinion.

## 4. Feature-by-feature

| Feature | Result | Notes |
|---|---|---|
| Home | Pass with issues | Loads with no console errors. 15 very small tap targets on mobile. Blog links go to the wrong place (H7). |
| Daily / Weekly Horoscope | Page loads | Card draw and streak not exercised. Western sun-sign based. |
| Janma Kundali | Form and sign-in gate pass | Result needs login. |
| Love Compatibility | Partly tested | Page loads. Submit not verified. |
| Namank Jyotish | Fail on validation | H9. |
| Ratna Jyotish | Form, validation, gate pass | Clear field errors. Result needs login. |
| Lucky Vehicle Number | Form, validation, gate pass | Result needs login. |
| Baby Name Jyotish | Form, validation, gate pass | Result needs login. |
| Muhurat Finder | Issue | Logo image broken (`/images/muhurat-logo.png`). |
| Tarot | Page loads | Reading not exercised. |
| Palmistry | Unavailable | H8. |
| Inner Voice (5 pages) | Pages load | Submit is correctly disabled when empty. AI replies not tested. |
| Astrologers | Pass with issues | Signed-out "Chat" correctly goes to login. All 3 are offline. Language is spelled "Gujrati". One profile URL is `/astrologers/komal` but shows Nupur Chaurasia. |
| Become an Astrologer | Page loads | Application not submitted. |
| Shop | Fail | Search, category filter and empty state work. Purchase impossible (B1). |
| Puja | Fail | B2, H4. Quantity buttons have no accessible name. |
| Chadhawa | Fail | B3, B6, H1. |
| Live Darshan | Partial | Kashi Vishwanath embeds a YouTube stream. H3. |
| Family Functions | Fail | H2. |
| Spiritual Books | Downloads pass | See section 3. |
| Mantras & Chants | Pass | 8 mantras, full width, audio plays. |
| Register / Login | Pass | Required-field messages show. A wrong password gives a generic error. |
| Forgot / Reset password | Pages load | Email not sent during testing. |
| Protected pages | Pass | `/dashboard`, `/admin`, `/astrologer-dashboard` redirect to login. Admin and wallet APIs return 401. |
| Contact | Partial | Browser validation blocks empty submit. Form fields lack linked labels. B4. |
| About / FAQ | Pass with issues | FAQ page has no H1. |

## 5. Language, SEO, performance, security

**Hindi:** the menu and part of the home page translate, but Shop, Blog, Contact, About, Puja, Astrologers and most of Books stay in English. Other languages were not tested.

**SEO and sharing**
- No `robots.txt` or `sitemap.xml` (both return the app's HTML).
- Unknown URLs return HTTP 200 instead of 404.
- Link previews use **Lovable's** image and `@Lovable` handle (`frontend/index.html`).
- Many pages share the title "Bhagya Astro". Two `TODO` comments ship in the HTML.
- Footer says 2024.

**Performance**
- Main JavaScript file is about 890 KB compressed. Split it by route.
- `favicon.ico` is about 820 KB. It should be a few KB.

**Security (surface checks only)**
- API sends HSTS, `nosniff` and frame protection.
- The website sends HSTS only. Add `X-Frame-Options` or `frame-ancestors`, `X-Content-Type-Options` and a Content Security Policy.

**Accessibility:** several search boxes rely on placeholder text with no label, and some icon-only buttons have no name.

## 6. Not tested

- Anything behind sign-in: reading results, dashboard, wallet, recharge, paid chat, orders, admin and astrologer panels.
- Real sign-up, payments, emails, contact, newsletter or application submissions.
- Safari, Firefox, physical phones, load testing, penetration testing.
- Accuracy of astrological calculations.

**Next step:** provide a test account with wallet credit on a staging copy and a payment gateway in test mode, so the signed-in and payment flows can be tested.

## Suggested order of work
1. B4, B6, H1 to H4 (text and config changes, quick).
2. B5 policies and the book permissions.
3. B1 to B3: finish checkout or hide the three sections.
4. H6 to H9, then SEO, performance and translation.
