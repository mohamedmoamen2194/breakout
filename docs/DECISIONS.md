# Decisions and open questions

This file records architecture and product choices made while building the first milestone, with the reasoning and the known gaps. Update it when a decision changes.

## Authentication

- **Custom session auth instead of NextAuth.** Email/password is the only method required, and the PRD defers SSO. A small `jose` HS256 JWT stored in an httpOnly cookie (`breakroom_session`, 7 days) keeps the dependency surface small.
- **No email verification in this milestone.** Registration signs the user in immediately. `User.emailVerifiedAt` exists for later.
- **No password reset yet.** Needs an email provider and token flow. Treat as the next auth work item.
- **Registration creates a personal account** with default `PersonalBreakSettings` and notification preferences. Organization joining is via invitations/admin, which is not built yet.
- Passwords are hashed with bcrypt (cost 10). Session secret comes from `AUTH_SECRET`; production must use a real random value.
- `src/middleware.ts` only checks cookie presence, not validity, to keep the edge path cheap. Pages call `requireUser()` for the authoritative check.

## Break policy precedence

- **Organization policy wins over personal settings.** If an active `PolicyAssignment` targets the user's organization, `getEffectiveBreakConfig` returns that policy and the profile UI hides personal allowance fields. Otherwise personal settings (or defaults) apply.
- Defaults when nothing is configured: 60 minutes/day, 5-minute warning, unscheduled breaks allowed.
- Policy assignments are resolved by `targetType = ORGANIZATION` and `targetId = organizationId`. Department/employee-targeted assignments exist in the schema but are not used by the resolver yet.
- `allowOverlappingSlots` comes from the org policy; the personal fallback is `false`.

## Time and day boundaries

- **Today is currently defined in UTC** (`startOfUtcDay`) for slots and daily allowance, even though users have a `timezone` field used for display. This is a known limitation: a user in UTC-8 sees their day roll over at 16:00 local time.
- **Decision for milestone 1:** ship with UTC boundaries and document it, rather than introduce date-fns-tz and per-user day math without tests. The next step is to compute day windows in the user's timezone and store `BreakSlot.day` consistently.
- Recorded break length has a **1-minute minimum** (`minutesBetween`) so quick start/stop mistakes do not create zero-minute records.
- **Unscheduled breaks default to 15 minutes** when no slot is selected.
- Active break UI computes elapsed time on the client from `startedAt`; the server is the source of truth when ending a break.

## Data integrity

- **One RUNNING session per user** is enforced by a partial unique index:
  `BreakSession(userId) WHERE status = 'RUNNING'`. The action also checks first, but the index closes the race. A P2002 error is treated as "already on a break".
- Schema uses `cuid()` ids, cascading deletes for user-owned data, and explicit enums for statuses.
- Group order summaries are **coordination only**. No payment intent, restaurant integration, or charge is recorded. `estimatedTotalCents` is a display estimate.

## Circles, availability, and notifications

- **Availability is opt-in and time-boxed.** Sharing writes a new `Availability` row with `expiresAt`; expired rows are ignored. Clearing availability deletes the user's rows.
- Availability audience is stored as `CIRCLE` or `ORGANIZATION`. Home and circle views include `CIRCLE` shares from circle members, and `ORGANIZATION` shares only when the viewer shares an organization with the author (and, on a circle page, when the circle belongs to that organization).
- **Chat is not real-time.** Messages persist and appear on navigation/revalidation. There is no polling, SSE, or WebSocket in this milestone.
- **Notifications are in-app only.** `NotificationPreference.pushEnabled` exists but push is not implemented. Preferences currently toggle the stored `inAppEnabled` flag; notification creation does not yet suppress categories.
- Notification taps mark as read via a server action, then redirect to `href`. Mark-all-read is a bulk `updateMany`.

## Theme and personalization

- **Theme is stored per device** via `next-themes` (system/light/dark), not in `UserProfile.themePreference`. Cross-device theme sync was not part of the milestone, and per-device matches OS expectations.
- `UserProfile.themePreference` remains unused and can back future sync.

## UI and design system

- The product is presented as **BreakOut**. The npm package, database name, session cookie, and other internal identifiers remain `breakroom` to avoid a compatibility churn.
- Tokens are implemented as CSS variables with a dark set under `.dark`, mapped into Tailwind v4 via `@theme inline`. Light and dark palettes were revised for WCAG contrast; avoid new low-opacity body text.
- Visual direction is bold and editorial: warm cream/dark brown surfaces, oversized Jost display type, strong rules, 2px borders, offset shadows, square badges/avatars, and limited rounding.
- A public landing page lives at `/`. It uses `getSession()` only to choose header and CTA destinations; authenticated users are not redirected away.
- Typography: Jost (display), Instrument Sans (body), Spline Sans Mono (numeric/tabular).
- The clean wordmark assets are generated by `scripts/generate-wordmarks.mjs` into tight-cropped SVGs with viewBox `36.47 1523.17 4280.74 1118.77`. `Wordmark` renders these directly with `height` and `w-auto`; it no longer crops a tall source SVG.
- PWA icon PNGs are generated from `public/Icon.svg` by `scripts/generate-icons.mjs`. The maskable variant places the mark at ~74% of the canvas on the brand orange. These icon assets are for PWA/favicon use, not app chrome.

## Infrastructure

- Local Postgres runs in Docker on host port **5433** to avoid clashing with a native Postgres on 5432.
- Docker Desktop must be running; `docker compose up -d` starts `breakroom-db`.
- Prisma 6 seed configuration in `package.json` (`"prisma": { "seed": ... }`) warns as deprecated for Prisma 7; left as-is until the upgrade.
- Migrations include a hand-written partial unique index. On Windows, write SQL without a UTF-8 BOM (PowerShell 5.1 `Set-Content -Encoding utf8` adds one and breaks Postgres).

## Deferred work (candidate next milestones)

1. Timezone-correct day boundaries and DST tests.
2. Real-time updates for chat/notifications (SSE or a managed realtime service).
3. Admin portal: policy CRUD, department/team assignment, invitations, audit views.
4. Password reset + email verification, then optional SSO.
5. Push notifications and per-category suppression at notification creation.
6. E2E tests for the break lifecycle and circle flows.
