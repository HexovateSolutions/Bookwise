# Release and operations

## Prepare a separate environment

Use a dedicated staging PostgreSQL database or isolated Neon branch for acceptance testing. Never run test bookings or test seeds against the salon database. Use separate authentication secrets and email configuration for each environment. Restrict database access and keep environment values in the host's secret manager, outside Git.

Choose a hosting plan that permits the salon's commercial use. Vercel's Hobby plan is for personal, non-commercial use. A paid commercial plan or another suitable Next.js host is required for a commercial deployment. The host-provided HTTPS URL can be used without a custom domain. Obtain approval for any paid resources before provisioning.

## Configure and release

1. Set `DATABASE_URL`, a unique random `AUTH_SECRET` of at least 32 characters, and `AUTH_URL` to the public HTTPS origin. On Vercel the app can use `VERCEL_PROJECT_PRODUCTION_URL` when `AUTH_URL` is omitted. Configure `EMAIL_SERVER` and `EMAIL_FROM` together for password reset. Use a verified sender and a supported SMTP transport. Never paste secrets into chat or commit them.
2. Run `npm run release:check-config` in the target environment. This checks values without connecting to the database or printing them.
3. Back up the intended database before migrations. Confirm its identity in the hosting secret manager. Run `npm run db:generate` and `npm run db:migrate` against the intended database. The migration needs permission to install `btree_gist`. For Neon use a direct connection for migration and backup, and the pooled connection for application traffic. The current Prisma configuration reads `DATABASE_URL` for migrations, so set it to the direct URL in the migration job only.
4. For a new database only, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` securely in the seed job and run `npm run db:seed:release`. It creates the settings and initial admin without demo services. Existing admin passwords are preserved. Review the target email first because a different email creates another admin. Remove seed credentials from the job after use. Configure real services, staff, address and hours in the admin interface.
5. Run `npm test`, `npm run lint`, `npm run security:scan`, and `npm run test:m11` in a suitable CI environment. Build with `npm run build` and start with `npm start` on a Node host. The build generates the Prisma client. On Vercel import the repository as a Next.js project, select the project root and use `npm run build`. Configure the migration job separately before accepting traffic. Do not run the development seed in production.
6. After deployment run `npm run release:smoke -- --url https://YOUR_HOST` from a trusted machine. This performs read-only public checks. Verify login and secure cookies in a browser over HTTPS. Exercise booking flows with test accounts only on staging.

## Backups and recovery

Use the provider's protected backups and retention controls. For an independent logical backup, use a direct PostgreSQL connection configured through a secure PostgreSQL service or secret manager, then run `pg_dump --format=custom --file=PATH` to an encrypted location outside the repository. Restrict access because backups contain personal data and password hashes. Never include connection strings in logs.

Restore into a newly created isolated database using `pg_restore --exit-on-error --no-owner --no-privileges --dbname=RESTORE_DATABASE PATH` with the restore connection configured securely. Verify migrations, table counts, appointment integrity and the overlap constraint. Run the application against that isolated restore to verify access. Never restore over the salon database during a test. The automated M11 test verifies dump and restore using synthetic data only.

## Monitoring and rollback

Monitor `/api/health` for HTTP 200 and alert on 503 or repeated failures. It checks database connectivity and returns no connection details. Configure host log retention and alert on structured `request_failed` and `database_health_failed` events. Avoid logging request bodies, cookies, credentials or connection strings.

If a release fails, pause booking traffic as appropriate and roll back the application to the last healthy deployment. Database migrations may require a separate reviewed recovery plan. Do not reverse migrations or restore data over production automatically. Restore a backup to a separate database first, verify it, and obtain approval before any production cutover.

## Manual acceptance on staging

For local acceptance, run `npm run staging:start` with PostgreSQL tools installed. This builds a disposable local application and database. In another terminal run `npm run staging:info` to find the URL and private local test-account file. The staging process stays running until stopped. Run `npm run staging:stop` when finished to remove the database and account file. Do not use salon credentials. Email is captured locally and is not delivered to real inboxes. This local environment cannot verify a hosted HTTPS deployment.

- Open Home, Services, Our People and Book on desktop and phone. Check navigation, keyboard focus and no horizontal scrolling.
- Register two test customers. Book from a phone-sized browser and check the confirmation reference and dashboard. Confirm the assigned stylist and admin can see the booking, while the second customer cannot.
- Open the same available slot in two sessions and submit together. Exactly one booking should succeed. Confirm rescheduling to an occupied slot is rejected.
- Cancel a booking outside the cutoff and confirm the slot reappears. Inside the cutoff, confirm cancellation is blocked. Reschedule to a free slot and verify the old slot is released.
- Download the calendar event and verify the salon address and time. Update the customer profile, refresh and sign in again to verify persistence.
- Check stylist and admin permissions, booking status and payment-at-salon updates. Verify password reset with staging email and that the old session is revoked.
- Check HTTPS, secure/HttpOnly session cookies, security headers, health monitoring and a successful isolated restore. Confirm previous module gates before release.
