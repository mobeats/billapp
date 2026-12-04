# Billapp

Billapp is being migrated from a Base44 export to a self-hosted frontend using Supabase for authentication and application data. The current application is a React/Vite app. A gradual exploration of a simpler, multi-page HTML/CSS/JavaScript frontend is planned; this is not yet a replacement for the existing app.

## Current application

- React and Vite frontend with hash-based routing.
- Supabase authentication for email/password registration, login, email confirmation, and password recovery.
- Supabase-backed business profiles, customers, invoices, invoice items, and business logos.
- German, English, and Polish interface translations.
- Invoice editing, preview, calculations, and PDF generation.
- Row Level Security (RLS) is used to restrict access to each authenticated user's data.

The application is based on the Base44 export stored in `billapp-base44-backup.zip`. Old Base44 data is not imported.

## Planned gradual frontend exploration

The project may move gradually toward separate pages, following a structure such as:

- `index.html` — public landing page
- `login.html` and `register.html` — authentication pages
- `dashboard.html` — dashboard
- Additional pages for invoices, customers, and the business profile
- Shared CSS files and browser-side JavaScript modules

The first step is limited to a standalone landing-page prototype. It should reproduce the current landing page's design while keeping CSS and JavaScript separate. It does not connect to Supabase and does not change login, registration, dashboard, or other application functionality.

**The prototype is not the production application.** The current React/Vite app remains the working version until any future replacement is completed, tested, and explicitly approved.

## Development safety and branches

- The default branch is `main`; it must not be used for experimental frontend work.
- Work on the migration/prototype should stay on a dedicated working branch, currently `migration/base44-to-supabase`, unless a separate preview branch is explicitly created.
- Small, related changes may be made sequentially on the same working branch. Separate branches are useful for independent or parallel work, but are not required for every small change.
- Do not deploy prototype work to the existing GitHub Pages site. Use a separate local preview or an independently configured preview environment.
- Do not change production DNS, GitHub Pages configuration, or Supabase settings as part of the landing-page prototype.

## Run the current React/Vite app locally

1. Install Node.js 20.19+ and pnpm 11.25.0.
2. Run `pnpm install --frozen-lockfile --ignore-scripts`.
3. Copy `.env.example` to `.env.local` and set the Supabase project URL and publishable key.
4. Run `pnpm dev` and open the local address printed by Vite.

The public `.env.production` uses the project's Supabase publishable key. A publishable key is intended for frontend use; never put a Supabase service-role key or other secret in frontend code. Row Level Security remains the data-access control boundary.

## Supabase Auth setup

Email/password authentication is used for registration, login, and password recovery. Add the exact local and test-site callback addresses to Supabase Auth's Redirect URLs before testing email confirmation and password recovery. Provider login is not enabled in the current migration version.

## Build the current React/Vite app

Run `pnpm build`. The output is written to `dist/`. The current app uses hash-based routes so it can also work from a static subpath.

The existing GitHub Pages deployment is separate from the planned prototype work. Do not publish experimental files through the production Pages workflow.

## Data behavior

- Profiles use `profiles.id = auth.uid()`.
- Customers and invoices are written with the authenticated user's ID and are constrained by the existing RLS policies.
- Invoice line items are stored in the invoice JSON field for edit and PDF rendering, and mirrored to `invoice_items`.
- Logo files use the existing `business-logos` storage bucket and each user's own folder.
- Country defaults set Germany to EUR and Poland to PLN. The user can override currency; USD is available.
- Tax rate defaults to the business profile and can be changed per invoice.

There is no Base44 SDK or Base44 deployment step in the current application.
