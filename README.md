# Durand Method app

Player app and coach dashboard for Durand Method (tennis fitness by Sébastien Durand).

- **Live:** https://app.durandmethod.com (branch `main`)
- **Test:** https://test.durandmethod.com (branch `test`)

Stack: Next.js · Supabase (logins, database) · Vercel (hosting).

## Environments

| | Branch | Supabase project | Vercel environment |
|---|---|---|---|
| Test | `test` | `durand-test` | Preview |
| Live | `main` | `durand-live` | Production |

Everything is built on `test` first. Merging `test` into `main` publishes to the live app.

## Settings (Vercel → Project → Settings → Environment Variables)

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys → publishable / anon key |

Set the **live** project's values for *Production* and the **test** project's values for *Preview*.
Without these the app runs in **demo mode** with sample players (nothing is saved).

## Database

`supabase/schema.sql` creates every table, the access rules and the test players.
Edit the three emails at the bottom, then paste it into Supabase → SQL Editor → Run.

Roles: `admin` (Phil), `coach` (Sébastien), `player`, `parent`. Staff roles come from the `staff` table (Settings page in the dashboard).
A player's account links to their player file automatically when they sign up with the same email.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the two values, or leave empty for demo mode
npm run dev
```
