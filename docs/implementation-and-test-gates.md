# SRS modules and test gates

The SRS is the requirements source. The separate salon guide is used only for visual direction. Each module below follows the SRS order; later modules must not be treated as passed until their listed checks are run against a configured application.

## Module map

| Module | Requirement coverage | Test gate |
| --- | --- | --- |
| M0 — foundation and design system | Responsive editorial storefront, reusable navigation/footer/buttons/forms, loading and error states, keyboard focus, small screen layout | Check home, service filters and header links at 360, 390, 768 and 1280 px; keyboard through all links/buttons; confirm no sideways scroll |
| M1 — database and domain model | Customers, staff roles, services, skills, hours/breaks, time-off, timezone settings, appointments, audit log, exact decimal price and booking states | Run migrations and seed twice; check no duplicate seed rows; insert an overlapping active appointment directly and confirm PostgreSQL rejects it; verify adjacent and cancelled appointments are accepted |
| M2 — authentication and roles | Customer registration/login/logout, hashed passwords, secure 8-hour JWT session, admin/stylist/customer authorization, one-time reset link, database-backed throttling | Register and log in; test bad password and duplicate email; sign out then open a protected API; request reset for known and unknown email; reset once and try the same link again; exceed login/reset limits |
| M3 — public pages | Menu categories, service details, stylist profiles, salon contact and hours, estimate pricing, sign-in handoff with service retained | Visit as signed-out guest; filter each category; hide a service and confirm it disappears from public list; verify estimate marker and login return URL |
| M4 — salon administration | Admin-only service create/edit/deactivate, stylist accounts and service skills, weekly hours/breaks, salon booking rules, audit events | Try admin endpoints as each role; create/edit/hide a service; set hours/breaks; set manual approval and lead/window rules; verify each saved change and audit row |
| M5 — availability | Whole-duration fit, breaks, time off, service skill, staff choice, lead time, booking window, interval, buffer, salon timezone and UTC conversion | Use the scheduling suite; compare an empty day, blocked day, break, busy slot, adjacent slot, DST transition, and a second stylist’s independent calendar |
| M6 — booking | Customer-only server-validated booking, price from database, summary, payment due at salon, confirmation reference, audit, overlap protection | Make a booking on a phone-sized view; send invalid service/stylist/time values; double-submit; send two simultaneous requests for one slot; exactly one must succeed |
| M7 — customer account | Private booking list, confirmation data, calendar file, cancellation window, reschedule, profile and ownership checks | Open own and another customer’s booking; cancel inside/outside the policy window; download `.ics`; reschedule into free and busy times; verify old slot is released only after a successful move |
| M8 — stylist workspace | Own assigned appointments and customer contact/note, allowed lifecycle changes, own working-hour visibility | Try to read/change another stylist’s appointment; mark confirmed as completed; try an invalid state change; verify the dashboard refreshes after booking changes |
| M9 — admin booking operations | Searchable paginated appointments, day/week calendar by stylist, booking history, walk-in/phone booking, rescheduling, lifecycle and payment changes, cancellation reasons, customer creation and account access | In a disposable database, verify filters and calendar, confirm/complete/no-show/cancel, change payment, reschedule to free and occupied slots, create a walk-in, deactivate and reactivate a test account, and inspect audit records |
| M10 — security/accessibility/performance | Server-side role and ownership checks, password hashing, safe validation, no secret/card logging, rate limits, labeled inputs, keyboard access, visible focus, non-color-only statuses | Run cross-role API checks, malformed inputs, rate-limit checks and a secret scan; keyboard through booking; throttle network to slow 3G; inspect Lighthouse and fix critical accessibility/performance findings |
| M11 — release and operations | Full automated flow, supported hosting configuration, database migrations/backup, safe operational logs and handoff instructions | Run all module gates on a staging URL and staging database; book concurrently; restore a database backup; verify HTTPS/cookies; document deploy and rollback steps |

## Automated checks present

`tests/scheduling.test.ts` covers interval boundaries, fitting the full service, active/cancelled bookings, breaks and time off, daylight-saving conversion, eligibility/window rules, role ownership, and booking-state transitions. It does not replace the database concurrency check: PostgreSQL must be configured for that test.

The stylist workspace opens on the salon's current date. Its date picker, appointment list, assigned services, profile and approved hours are available from the workspace navigation. Stylists can add their own time off, complete their own confirmed bookings and mark eligible bookings paid at the salon. Regular hours are managed by the admin. Stylist no-show changes are disabled in this version.

The admin booking desk is at `/admin/bookings`. Walk-in and phone bookings can bypass the customer lead time while still checking working hours, time off and occupied slots. The account access migration adds `active` and `sessionRevokedAt` to `User`. Apply it to the intended database after a backup before running this version. Deactivation revokes existing sessions even if the account is later reactivated.

## Things to verify in the running app

The public home and menu can be viewed with sample content. To exercise persistent account, schedule, and booking modules, set PostgreSQL up and use the local setup steps in the README. The initial admin account is created by the seed; add stylists, assign their services, and set their work hours from the admin screen before trying to book. A real reset message requires the salon’s SMTP values.

Before release, use a staging database and staging URL. Do not seed production with test accounts or sample bookings.
