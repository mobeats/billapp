# Billapp 2.0

A clean rebuild of Billapp using React, TypeScript, Vite, and Supabase @ https://www.billapp.de/
## Stack

- Frontend: React + TypeScript + Vite
- Database: Supabase PostgreSQL
- Backend: Supabase Edge Functions
- Authentication: Supabase Auth (email and password)
- Hosting: to be decided after reviewing the existing infrastructure

## Authentication setup

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` to the Billapp Supabase project URL.
3. Set `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's publishable key.
4. In Supabase Auth, enable email sign-ups and configure the production Site URL and allowed redirect URLs.
5. Run `npm install` and `npm run dev`.

The browser client must only use the publishable key. Never expose a Supabase secret or service-role key in frontend code.

## Development

```bash
npm install
npm run dev
```

## Security principles

- All invoice, customer, and profile data must be protected by PostgreSQL Row Level Security.
- Each user may only access rows owned by their own Auth user ID.
- Frontend route protection is for user experience; database RLS is the actual data-access boundary.
- Keep secrets out of the repository.
- The current dashboard uses clearly labelled demo data until the real data queries are implemented.

## Project principles

- Keep the application small, maintainable, and inexpensive to run.
- Build the UI first with demo data; connect the data layer in a separate implementation step.
