# Muhurat Finder: validation record

## Cross-check against Drik Panchang (read 2026-12-13/14)
Date: Tuesday 15 Dec 2026. Source: drikpanchang.com day-panchang pages for Mumbai, New Delhi, Bengaluru, Kolkata, Chennai.
Test: `backend/src/modules/muhurat/__tests__/crosscheck.test.ts`.

| Compared | Result |
|---|---|
| Tithi (Shukla Shashthi until 21:19), Nakshatra (Dhanishta until 11:52), Yoga (Harshana until 13:38), Karana (Kaulava until 08:21, Taitila until 21:19) | agree within 1 minute, all five cities |
| Rahu Kalam, Yamaganda, Gulika Kalam, Abhijit | agree within 1 minute (Drik prints whole minutes) |
| Sunrise / sunset (Mumbai, Delhi, Kolkata only; the fetch did not return the others) | within 1 minute |

Measured maximum difference: 1 minute (tolerance 1 passes, 0 does not: Drik rounds). Not compared: Rashtriya Panchanga (not obtained), Bengaluru/Chennai sunrise and sunset, Vishti karana timings, other dates. Earlier reference sets (Mumbai/Delhi, Vasai 10-12 Nov 2026) remain in `muhurat.test.ts` and `vasai.test.ts`.
