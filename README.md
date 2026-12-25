# BookWise Salon

A salon booking website built from the BookWise Software Requirements Specification. The separate project guide informed the soft lavender, warm-neutral visual direction only.

**Live website:** [BookWise on Vercel](https://bookwise-fawn-ten.vercel.app/)

## Stack

- Next.js App Router and TypeScript
- PostgreSQL and Prisma ORM 7
- Auth.js credential sessions, bcrypt password hashes and role checks
- Responsive storefront and customer, stylist, and admin views
- Node’s test runner and Vitest for scheduling and authorization rules

## Run locally

1. Install Node.js 22.18+ and PostgreSQL 15+.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (at least 12 characters).
3. Install dependencies with `npm install`.
4. Create the database tables with `npm run db:migrate`.
5. Add the starter menu and first admin with `npm run db:seed`.
6. Start the site with `npm run dev`, then open `http://localhost:3000`.

PostgreSQL must allow the migration to install the `btree_gist` extension. The initial migration adds a database exclusion constraint for overlapping active appointments, so simultaneous requests cannot book one stylist at the same time. Prices use fixed-precision decimal values; appointment timestamps are stored in UTC and shown in the salon timezone.

## Environment values

| Name | Required for | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Booking, accounts, admin, production | PostgreSQL connection URL |
| `AUTH_SECRET` | Secure sessions | Random secret; generate a unique value for each environment |
| `AUTH_URL` | Password reset links and local callback URL | App base URL, for example `http://localhost:3000` |
| `ADMIN_EMAIL` | First local database seed | The initial salon admin login |
| `ADMIN_PASSWORD` | First local database seed | At least 12 characters; store only in `.env` |
| `EMAIL_SERVER` | Password reset email | SMTP URL from the salon’s email provider |
| `EMAIL_FROM` | Password reset email | Verified sender address from that provider |

V1 charges nothing online. The booking summary clearly says **Pay at salon**. No payment gateway, card fields, or card data are used.

## Quality checks

- `npm test` runs TypeScript checking and scheduling/role tests.
- `npm run lint` runs ESLint.
- `npm run build` checks the production build.
- [Salon photography and source credits](docs/salon-photography.md) documents the optimized local images and service fallbacks.
- `npm run test:m11` builds and tests an isolated production application against a new disposable PostgreSQL cluster. It requires PostgreSQL tools and Chrome. It checks concurrent creation and rescheduling, mobile registration, role dashboards, secure cookie flags, release seeding and backup restoration. It never uses the salon database.

## Release and operations

See [the release runbook](docs/release-runbook.md) for hosting, environment setup, migrations, backup restoration, rollback and manual acceptance checks. Production deployment and HTTPS acceptance require an approved hosting environment and a production URL.

Detailed feature and manual acceptance checks are in [`docs/implementation-and-test-gates.md`](docs/implementation-and-test-gates.md).

## Current setup boundary

The storefront has sample content while no database URL is configured. A real booking, sign-in, dashboard or staff action needs the PostgreSQL schema and seed above. Password reset needs SMTP values; card payment is deliberately outside V1. Set the salon’s real timezone, contact details, stylist profiles and hours from the admin page before accepting bookings.
