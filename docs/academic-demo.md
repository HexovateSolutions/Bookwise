# Academic demo catalogue

Keep the original salon database separate from the public demo. The catalogue copy reads active services, public stylist profiles and working hours, and salon settings from the local `DATABASE_URL`. It writes to the dedicated `bookwise-demo` Neon endpoint supplied as `DEMO_DATABASE_URL`. Customer accounts, bookings, staff emails, phone numbers and password hashes are not copied. Existing demo entries are retained.

## Copy the catalogue

1. Confirm the local `.env` points to the original salon database.
2. In Neon, open **bookwise-demo → Connect** and copy its pooled connection string.
3. In PowerShell 7, from the project folder, run the commands below. Paste the connection string only into the masked prompt. Do not share it in chat.

```powershell
$env:DEMO_DATABASE_URL = Read-Host 'Demo database URL' -MaskInput
try { npm run demo:copy-catalog } finally { Remove-Item Env:DEMO_DATABASE_URL }
```

The command reports service and stylist counts. It does not change the source database. It requires the demo database to have already been initialized by the demo deployment.

## Vercel

Use the existing `bookwise` project with `DATABASE_URL` pointing to `bookwise-demo` and `DEMO_INITIALIZE=0` after initial setup. Redeploy `main` if environment variables changed. The existing deployment URL remains the link to share. Set `AUTH_SECRET` and the SMTP URL and sender privately in Vercel.

Registration and bookings use the demo database. Resend's `onboarding@resend.dev` sender only delivers to the Resend account owner. Sending password-reset emails to a professor's address requires a verified sender domain or another configured SMTP provider that permits that recipient.
