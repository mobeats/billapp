# Billapp 2.0

A clean rebuild of Billapp using React, TypeScript, Vite, and Supabase.

## Stack

- Frontend: React + TypeScript + Vite
- Database: Supabase PostgreSQL
- Backend: Supabase Edge Functions
- Authentication: Supabase Auth
- Hosting: to be decided after reviewing the existing infrastructure

## Development

```bash
npm install
npm run dev
```

## Project principles

- Keep the application small, maintainable, and inexpensive to run.
- Keep secrets out of the repository.
- Enforce user data isolation with PostgreSQL Row Level Security.
- Build the UI first with demo data; connect Supabase after the core flows are agreed.
