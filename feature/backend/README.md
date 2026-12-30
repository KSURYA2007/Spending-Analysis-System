# SpendWise backend

The Node.js API connects the frontend to Supabase Auth and Supabase
PostgreSQL. Supabase Auth manages passwords and sessions; this API maps each
verified Supabase identity to a SpendWise profile and scopes data access to it.

## Setup

Requires Node.js 20+ and a Supabase project.

1. In Supabase, open the SQL Editor and run `feature/database/02_create_tables.sql`,
   `05_indexes.sql`, then optionally `03_insert_sample_data.sql`. Supabase
   already provides the `postgres` database, so do not run
   `01_create_database.sql`.
2. In Supabase project settings, enable Email authentication. If email
   confirmation is enabled, signup asks the user to confirm before logging in.
3. Copy `.env.example` to `.env`. Fill in `SUPABASE_URL`, the project's
   publishable/anon key, and the PostgreSQL connection string from Supabase's
   **Connect** panel (use the session pooler on port 5432 or transaction pooler
   on port 6543). URL-encode special characters in the database password.
   Keep `.env` private; never use or expose the Supabase service-role key.
4. From this folder, install dependencies and start the API:

   ```powershell
   npm install
   npm start
   ```

The API listens at `http://127.0.0.1:3000` by default. Open
`feature/frontend/index.html` with VS Code Live Server. The frontend calls
`http://127.0.0.1:3000/api`; set `window.SPENDWISE_API_URL` before
`js/api-client.js` loads if the API runs elsewhere.

Run backend tests with `npm test`.

## API

Public account endpoints:

- `POST /api/auth/register` with `{ "name", "email", "password" }`
- `POST /api/auth/login` with `{ "email", "password" }`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`

Supabase access tokens are sent as bearer tokens. All other endpoints validate
the token with Supabase Auth and only access the linked user's records:

- `GET /api/auth/me`
- `GET /api/state?month=YYYY-MM`
- `PUT /api/state` with the selected month, transactions, and budgets
- `GET|POST /api/transactions`
- `GET|PATCH|DELETE /api/transactions/:id`
- `GET|PUT /api/budgets`
- `GET /api/analytics?month=YYYY-MM`
- `GET /api/health`

The optional bank profile in the frontend remains demo-only and is stored in
that browser; there is no real bank integration.
