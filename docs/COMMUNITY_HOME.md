# Community Home

The personal workspace opens Home. On mobile the bottom navigation is Home, Reports, Library, Profile, Menu; Menu opens the existing modal drawer. The top hamburger and middle quick-action button are removed. Request permissions remains available in the drawer and desktop tabs.

Home includes a welcome banner, calculated prayer times, source-linked Quran reflections and dua, announcements/events, Blood Bank, saved-report progress, targets, and an Explore services grid. No sample users, events, statistics or donor counts are seeded. The original emblem is unchanged. The decorative welcome banner is an original generated image and does not depict a verified local mosque.

## Content and privacy

Signed-in active accounts can read published community content. Master and Thana administrators use **Home → Explore services → Manage content** to create drafts, publish, edit, schedule or archive announcements, events, news and services. These actions use the existing leadership MFA policy. Expired or archived content and future scheduled announcements are hidden. Upcoming events are ordered by start; ongoing events remain visible until an explicit end.

**My tasks** stores private owner-only tasks, optional due dates, completion and archive state. Leadership roles do not grant access to other users' tasks. Task titles and publication content are encrypted using the existing backend key. Audit entries store actions and IDs without content. Permanent workspace erasure also clears private task content and archives the tasks.

Other services: daily dua meaning/source; calculated Hijri date with local-moon-sighting caveat; area-based Google Maps mosque search; Bangladesh 999 emergency link with official source. Community services and news use the same publication controls, rather than invented phone numbers or scraped content.

Prayer times come directly from AlAdhan over HTTPS, with a 15-second timeout and explicit retry. Default city is Dhaka, with selectable cities and locally saved Karachi/MWL/ISNA and Asr settings. The five prayer times, next prayer and countdown use timezone-aware ISO timestamps for today and tomorrow. This is a calculated timetable, not a mosque's jamaat timetable. Settings do not request GPS. No API secrets or personal profile information are sent to AlAdhan. Offline/unavailable times are shown as unavailable, not fabricated. The CSP allows this one additional API origin.

## API

- `GET /api/v1/community?kind=ANNOUNCEMENT|EVENT|NEWS|SERVICE&offset=0`: published feed, 50 rows per page.
- `GET/POST /api/v1/community/manage`: leadership content management, maximum 200 active created items per author.
- `PUT /api/v1/community/manage/{id}`: version-checked update/archive.
- `GET/POST /api/v1/community/tasks`: owner-only tasks, maximum 100 active tasks per owner.
- `PATCH /api/v1/community/tasks/{id}`: owner-only, version-checked completion/archive.

## Coordinated production rollout

The backend and frontend commits are separated so an existing backend never serves a frontend requiring unavailable routes.

1. Pass CI including PostgreSQL migrations, runtime role permissions, API authorization tests, frontend tests and static builds.
2. As database owner run `infra/supabase/prepare_0007.sql` once. It creates only the additive table/indexes and server-only RLS policies/grants, leaving the recorded version at 0006 so the previous API stays healthy. Verify anonymous/browser grants are false and runtime read is true. Do not run this on an already prepared schema.
3. Publish the backend commit to main, then manually deploy that commit on the existing Render service. Confirm readiness and that unauthenticated community requests return 401/403, not 404/500. The compatible backend accepts recorded versions 0006 and 0007.
4. Run `infra/supabase/finalize_0007.sql` to record the prepared migration. Confirm readiness again.
5. Publish the frontend commit to main and wait for Cloudflare Pages and CI success. Verify authenticated mobile Home, drawer, reports, private tasks, content publishing and prayer provider behavior on the live app.

For fresh schemas use Alembic `upgrade head` or the existing fresh SQL renderer, then the updated runtime permissions script. Do not combine the manual preparation path with Alembic upgrade on an already prepared table.

If the frontend must be rolled back, revert its commit; reports and profile data remain intact. Keep the additive table and the compatible backend; do not downgrade or delete tasks/content as a rollback shortcut. The prior backend may be redeployed only while the recorded version is 0006 (or after an explicitly reviewed migration-marker rollback). Never drop production data to recover a UI deployment.
