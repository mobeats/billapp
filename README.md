# Billapp Supabase Test Version

This application is based on the Base44 export in `billapp-base44-backup.zip` and uses Supabase for authentication, customer records, business profiles, invoices, invoice items, and business logos. It does not import old Base44 data.

## Run locally

1. Install Node.js 20.19+ and pnpm 11.25.0.
2. Run `pnpm install --frozen-lockfile --ignore-scripts`.
3. Copy `.env.example` to `.env.local` and set the Supabase project URL and **publishable** key.
4. Run `pnpm dev` and open the local address printed by Vite.

The public `.env.production` uses the project's Supabase publishable key. It is intentionally suitable for frontend use; it contains no secret or service-role key. Row-level security remains the access control boundary.

## Supabase Auth setup

Email/password authentication is used for registration, login, and password recovery. Add the exact local and test-site callback addresses to Supabase Auth's Redirect URLs before testing email confirmation and password recovery. No provider login is enabled by this test version.

## Build

Run `pnpm build`. The output is written to `dist/`. The Vite app uses hash-based routes so it can also work from a static subpath. The repository's existing GitHub Pages configuration is not changed by this migration branch.

## Data behavior

- Profiles use `profiles.id = auth.uid()`.
- Customers and invoices are written with the authenticated user's ID and are constrained by the existing RLS policies.
- Invoice line items are stored in the invoice JSON field for edit and PDF rendering, and mirrored to `invoice_items`.
- Logo files use the existing `business-logos` storage bucket and each user's own folder.
- Country defaults set Germany to EUR and Poland to PLN. The user can override currency; USD is available.
- Tax rate defaults to the business profile and can be changed per invoice.

There is no Base44 SDK or Base44 deployment step in this test version.
