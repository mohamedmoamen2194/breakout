# BreakOut

BreakOut is a mobile-first PWA for planning flexible work breaks, keeping an honest record of break time, and coordinating breaks and lunch with colleagues and communities.

The app is built from `Breakout_PRD.md` and `Breakout_design_system.md`. The editorial wordmark lives in `public/` as tight-cropped brand, inverse, and mono SVGs. `Icon.svg` is retained only for PWA and favicon assets.

## Stack

- Next.js 15 (App Router, Turbopack) + React 19 + TypeScript
- Tailwind CSS v4 with design tokens in `src/app/globals.css`
- Prisma 6 + PostgreSQL 17 (local Docker, port 5433)
- Custom JWT session auth (`jose`, HS256, httpOnly cookie) + `bcryptjs`
- Zod validation, server actions for mutations
- PWA manifest, service worker with offline fallback, generated PNG icons (`sharp`)

## Getting started

Prerequisites: Node 20+, Docker Desktop.

```powershell
Copy-Item .env.example .env
# edit AUTH_SECRET to a long random value
docker compose up -d
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Open http://localhost:3000.

### Demo accounts

Seeded by `npm run db:seed`, all with password `breakroom123`:

| Email | Role | Notes |
| --- | --- | --- |
| alex@breakroom.app | Admin | Northwind Studio, has circles, slots, and history |
| maya@breakroom.app | Employee | Design circle member |
| theo@breakroom.app | Employee | Polls and messages |
| priya@breakroom.app | Employee | Availability and invitations |
| jonas@breakroom.app | Employee | Recent break history |
| lena@breakroom.app | Employee | Circle owner |

Accounts are not tied to a real email provider. Registration is open and creates a personal (organization-less) account.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript with no emit |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Create/apply a dev migration |
| `npm run db:seed` | Reseed demo data |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:reset` | Drop, migrate, and reseed the database |
| `npm run icons` | Regenerate PWA PNGs and `src/app/icon.svg` |
| `npm run wordmarks` | Regenerate tight-cropped wordmark SVGs |

## Feature scope (first milestone)

Implemented:

- Public landing page at `/` with product positioning, live break preview, and auth-aware calls to action
- Email/password sign-in and registration, session cookie, route protection
- App shell with responsive sidebar/bottom nav, unread activity badge
- Home: allowance summary, active break, upcoming slots, shared availability, circles, notifications, recent breaks
- Break planner (`/breaks`), active timer (`/breaks/active`), history (`/breaks/history`)
- Circles list and detail: chat, members with opt-in availability, food polls, group order summary
- Activity feed with in-app notifications and mark-all-read
- Profile: identity, org/role/department, availability sharing, notification preferences, theme, personal break settings, sign out
- PWA basics: manifest, service worker, offline page, installable icons

Deferred / not built yet:

- Admin portal, policy editing, invitations by email, organization onboarding
- Password reset and email verification
- Real-time chat/notifications (no WebSocket/SSE; pages render on request/navigation)
- Push notifications
- Payments or restaurant ordering (group order is coordination only)
- Break timezone preference per user (days are currently UTC; see `docs/DECISIONS.md`)

## Project structure

```
prisma/            schema, migrations, seed
public/            brand SVGs, service worker, generated icons
scripts/           icon and wordmark generation
src/app/(auth)/    login, register
src/app/(app)/     authenticated shell: home, breaks, circles, activity, profile
src/components/    UI primitives, brand, app shell, feature components
src/lib/actions/   server actions (auth, break, slots, profile, circles, notifications)
src/lib/auth/      session/token helpers and current-user
src/lib/           db client, break service/timing, utilities
docs/DECISIONS.md  architecture and product decisions
```

## Notes

- The local database runs on host port **5433** because port 5432 is commonly occupied by a native PostgreSQL install. Change `docker-compose.yml` and `DATABASE_URL` together if needed.
- The service worker never caches authenticated HTML; it falls back to `/offline`.
- `npm run icons` requires the `sharp` dev dependency and is not part of the build.
- The visual system is intentionally editorial: warm cream/dark brown palettes, oversized display type, strong rules, square badges/avatars, and limited rounding. Keep low-opacity body text out of new UI.
- `BreakOut` is the product name; the npm package, database, and internal identifiers still use `breakroom`.
