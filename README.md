# Inés & Rui — wedding website

Single-page site (`public/index.html`) + a small Next.js API for RSVPs and the admin panel.

- **Guests** RSVP with the code **RIR2027** (no account needed). Each guest only ever sees their own answer.
- **Admin** panel: `/#admin` → login at `/login` (emails in `ADMIN_EMAILS`, users created in Supabase → Authentication).
- **Data**: Supabase table `docs` (EU region recommended). RLS on, no public policies — only the server can read/write.
- **Google Sheets**: every RSVP rewrites the `RSVP` tab of the sheet via an Apps Script web app (`google/apps-script.gs`).

## Deploy
1. Supabase → new project (EU) → SQL Editor → paste `supabase/schema.sql` → Run.
2. Supabase → Authentication → Users → Add user (email + password) for each admin.
3. Push this folder to GitHub → Vercel → Import → add the env vars from `.env.example` → Deploy.

## Editing content
- Schedule and FAQ: from the admin panel.
- Everything else (texts, photos, IBAN `GIFT_IBAN`): `public/index.html`, then commit — Vercel redeploys automatically.

## Local
`npm install && npm run dev` — without Supabase it uses `.data/docs.json`; set `ADMIN_EMAILS` and `ADMIN_PASSWORD` in `.env.local` to log in.
