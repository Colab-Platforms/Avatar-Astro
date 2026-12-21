# Feature test matrix
| Feature | Route | API | External | Status |
|---|---|---|---|---|
| Register / login / session | /register, /login | /api/auth | email, SMS, Google | Partially tested (password flow passed; OTP, Google not) |
| Birth chart, D1, D9 | /birth-chart | /api/gemstone-calculator/kundali | geocoding | Passed |
| Vimshottari Dasha | /birth-chart | /api/dasha/report | none | Passed |
| Guna Milan | /compatibility | /gemstone-calculator/match | none | API passed (order test: same total 25.5); UI journey not run |
| Compatibility AI analysis | /compatibility | /api/compatibility | LLM | Accuracy not verified |
| Muhurat finder | /muhurat-finder | /muhurat/search | none | API passed; logo broken (B06); event rules unverified |
| Lucky vehicle number | /lucky-vehicle-number | /vehicle-number | none | API passed; 1 failing UI test (B09) |
| Baby name | /baby-name-jyotish | /baby-name | none | API passed |
| Ratna / gemstone | /ratna-jyotish | /calculate | LLM for text | Partially tested (input validation only) |
| Daily / weekly horoscope | /horoscopes, /zodiac | /api/interpretation | LLM | Live GET returns 200; content not reviewed |
| AI chat, Inner Voice | /inner-voice | /api/inner-voice | LLM, TTS | Blocked (paid provider) |
| Palm reading | /palm-reading | palm routes | LLM, image | Blocked; 2 failing tests |
| Tarot | /tarot | AI | LLM | Page loads only |
| Name destiny report | /name-destiny-report | /api/name-analysis | LLM | Page loads only |
| Wallet and recharge | /dashboard/wallet | /api/wallet | Razorpay | Partially tested (mock provider) |
| Astrologer chat and billing | /astrologers | /api/chat | sockets | DB suite passed; UI not tested |
| Puja, Chadhawa, temples | /puja, /chadhawa | public GET | none | Listing loads; booking not tested |
| Shop | /shop | /api/shop | none | Disabled in code (404 by design) |
| Darshan, devotion, blog, content | /avatar-live, /devotion, /blog | public | YouTube | Pages load |
| Admin panel | /admin | /api/admin | none | Access control passed; workflows not tested |
| Solar system | /solar-system | none | none | Page loads on live; local run redirected to / |
