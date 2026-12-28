# Personal syllabus assignments

The existing Library & syllabus tab opens a person's learning plan. The book browser remains available in one collapsed section. No new account role, database table, external paid service or background job is required.

## Assignment rules

Linked official membership takes precedence over self-reported category. Without a link, the saved personal category is explicitly labelled self-reported. Supporter and Associate plans are original app-developed learning proposals, labelled pending leadership approval until a Thana administrator approves them. They are not presented as official organizational syllabuses.

Worker uses the published Worker track. A Rukon candidate uses ক for secondary education or below, খ for higher secondary or above. Existing Rukons use annual ক/খ. Missing education produces a setup prompt, never a guessed track. Promotion to Rukon selects annual study even when an earlier preference says candidate. Optional higher study is opt-in. An administrator's explicit plan is retained until its category changes; incompatible candidate/annual education combinations are rejected.

Master/Thana assignment management reuses existing current_actor/MFA and Thana administrator checks. It shows assignment metadata, not private task contents or identity/contact details. Only the already assigned independent reviewer sees aggregate learning progress in Personal report reviews. Learning completion never changes official membership, account grants, or report approvals.

## Sources and coverage

Source: https://www.jamaatmedia.com/wp-content/uploads/books/syllabus-bangladesh-jamaat-e-islami.pdf (revised November 2022, fifth printing February 2024), visually checked for education rules, candidate memorization and annual requirements on 2026-12-28. Original book metadata is reused from BJILibrary; the full source remains linked for context and edition restrictions.

The API catalog is apps/api/app/data/syllabus.json. It adds annual ক, explicit Hadith/Fiqh choice groups, the mandatory supplementary Hadith book in খ, specified Quran passages, source volumes, and annual continuing-study tasks. Source-listed higher-study titles without working individual book links appear as named optional tasks; repeated source works are not added twice. The browsing metadata in apps/web/data/library.json is updated alongside it. Changes to organizational publications require editorial review; this is not a live synchronization service.

App-developed foundation plans use learning activities covering Quran, faith, prayer, Hadith and character; the Associate plan also includes service learning. No fixed organizational deadline or mandatory official reading requirement is invented for these categories. Leaders may add a personal learning note and retain the existing monthly targets interface.

## Storage and compatibility

Settings, leadership approval and task progress live under `syllabus` in existing encrypted goals storage. Existing goal writes preserve this additional state. Profile and report serializers retain their previous access boundaries. Every write checks profile version under the existing user-row lock. A conflict requires reload; no silent last-write-wins merge occurs.

Reading pages reuse the existing private reading list. Different catalog labels pointing to the same source book resolve to one existing reading entry. Checkpoints are self-reported for the exact required chapter/volume scope; generic page completion cannot silently satisfy a different scope. All prior plan checkpoints remain stored after assignment changes. Annual checkpoints are namespaced by Bangladesh calendar year; book pages and optional higher-study progress do not reset annually. Adding a book stages it in the existing reading form; explicitly save reading progress there as before.

## Rollout and rollback

Deploy the API and verify `/health/ready` before relying on the new syllabus UI. Publish the frontend from the same reviewed commit. No migration or runtime privilege change is needed. Rolling back the application leaves encrypted learning records intact; legacy goal updates must retain the compatibility preservation added in this release to avoid losing the syllabus key.

Validation covers official versus self-reported category, candidate/annual routing, education mismatch, local approval invalidation, owner isolation, choice validation, stale writes, preserved legacy assignment writes, annual rollover, private reviewer aggregates and duplicate source-book labels. Frontend tests cover personal source status, missing details, versioned checkpoint saves and recoverable connection failure.

## Release validation

2026-12-28: the synthetic installed Worker layout was checked in Chromium at 320, 390 and 430 CSS pixels. Document widths matched viewport widths at all three sizes; no input/select/button extended beyond the viewport, and the main syllabus surface remained transparent. This was browser-based fixture validation, not physical-device Safari testing. The temporary preview fixture is removed from the final production tree.

The feature head passed PostgreSQL quality, dependency-security and container smoke workflows on PR #33. Final release checks are rerun after removal of the fixture and the additional category-mismatch guard. The production release is not considered complete until Render is Live and the Pages production deployment succeeds.
