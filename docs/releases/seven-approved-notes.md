# Seven approved mobile and reporting updates

## Scope
1. Navigable Islamic, Bangladesh Bangla and English calendars with remembered selection, date details, events and source-labelled holidays.
2. Homepage English/Bangla switch and localized dates/numbers. Bottom navigation remains English.
3. Daily report auto-save with consent, visible Save Report, unlimited edits during the Bangladesh calendar day, server-enforced read-only past entries.
4. Remove the greeting Edit profile shortcut; the existing Profile editor remains.
5. Community Services hub reusing Blood Bank, events and emergency contacts. Categorized publications and private assistance requests with authorized Master/Thana administrator responses.
6. Installed-phone-only lake theme, generated decorative day/night scenery, moving foliage, nonblocking touch ripples, sunrise/sunset and weather effects, still/reduced-motion modes. The subsequently approved homepage uses sharp scenery with text and controls directly over it, without glass panels.
7. Blood Bank dashboard redesign using live consenting donor/request counts and existing donor/request workflows.

## Security and data
No schema, infrastructure tier, authentication, MFA or database permission changes. New assistance content and report state use existing encrypted records; assistance is excluded from public/shared feeds. Phone/address/NID data are never used for weather. Assistance eligibility is not restricted by political or religious affiliation.

Daily reports use Asia/Dhaka midnight independently of device timezone. Synced entries are logically complete and locked as soon as the day ends, including while the app is closed; this derives from server time and needs no paid scheduler. Browser memory is not a durable offline store: text that has not reached the server cannot be completed remotely. Status/error/retry and unload warnings distinguish unsynced changes. Same-day saves retain values. Monthly review submission remains explicit and cannot freeze an unfinished current-day entry.

## External data and limits
- Islamic calendar uses calculated civil Hijri dates with a user adjustment. Bangladesh moon sightings can differ; calculations and scheduled holidays are not presented as confirmed observations.
- Official 2027 Bangladesh Bank schedule: https://www.bb.org.bd/mediaroom/circulars/sdad/nov292026sdadl25e.pdf . Bank/regional holidays are labelled. Other years do not invent a holiday schedule.
- Bangladesh revised Bangla calendar starts 14 April, including Gregorian leap-year Falgun handling.
- Weather: https://open-meteo.com/en/docs . Free noncommercial service, 30-minute per-device caching, no API key. Attribution appears in nature settings. Forecasts can differ from actual conditions. Users choose a city; the optional location action sends only rounded coordinates (approximately 10 km precision), with explicit device permission. Failure falls back to device time without blocking application use. If usage approaches the provider's free limits, reassess caching/provider terms rather than silently upgrading infrastructure.
- Generated scenery is decoration, not a photograph of the user's location. Original brand emblem unchanged. The nature theme activates only in installed standalone displays up to 900 CSS pixels; ordinary browser pages keep their existing theme.
- Blood counts represent listed consenting available donors, current requests and self-reported fulfilled requests, not independently verified donations.

## Validation and deployment
Run frontend typecheck, Vitest, static production export and backend pytest. GitHub CI additionally checks PostgreSQL migrations, model drift and concurrency tests. Deploy the compatible backend first, then the frontend; preserve the latest production PWA installation-footer fix. Existing free Cloudflare Pages, Render and Supabase infrastructure stays in place.
