# EventPass Admin dashboard

A React single-page app (Vite) for organisers: create organisations and events, publish them, see registrations, check people in manually, export attendance as CSV and read simple attendance statistics. It also hosts the privacy policy and the account-deletion page that Google Play requires.

It talks to the same Supabase project as the Android app and uses only the publishable key; everything is protected by row level security and the SQL functions in `eventpass-backend`.

## Run locally

Requirements: Node.js 20 or newer.

1. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (Supabase dashboard > Project Settings > API).
2. Add `http://localhost:5173` as a redirect URL under Authentication > URL Configuration if you want the confirmation e-mail to return you to the dashboard.
3. Install and start:

   ```
   npm install
   npm run dev
   ```

4. Create an account with "I need an account", confirm the e-mail, sign in, then create an organisation and an event.

`npm run build` creates the production files in `dist/`.

## Pages

| Route | Purpose |
| --- | --- |
| `/login` | Sign in, or create an organiser account |
| `/` | Your organisations and events: create, edit, publish, unpublish, cancel |
| `/organisation/:id` | Members: add by e-mail as member or owner, remove |
| `/event/:id` | Registrations, manual check-in, undo check-in, CSV export, attendance per hour, check-in assistants |
| `/privacy` | Privacy policy (the same URL is linked from the Play Store listing) |
| `/delete-account` | Account deletion page required by Google Play |

## Deploy to Vercel

1. Push this folder to a Git repository (GitHub, GitLab or Bitbucket).
2. In Vercel, choose "Add New Project", import the repository and set the root directory to this folder.
3. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Deploy. Vercel detects Vite automatically; `vercel.json` rewrites every route to `index.html` so that deep links such as `/privacy` work.

After the first deploy, add the production URL (for example `https://eventpass-admin.vercel.app`) as a redirect URL in Supabase and use `https://your-domain/privacy` and `https://your-domain/delete-account` in Play Console (App content > Privacy policy and Data safety).

## Notes

- The dashboard never needs the `service_role` key. Adding members and check-in assistants works by e-mail through the SQL functions `add_organisation_member` and `add_event_admin`, which only accept accounts that already exist.
- Publishable keys are safe in the browser. Keep `.env` out of Git (it is listed in `.gitignore`).
