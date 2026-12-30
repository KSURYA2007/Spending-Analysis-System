> **Owner:** Deepika

# SpendWise – Smart Financial Risk Detection System (Database)

> **Track Your Money. Detect Your Risks. Control Your Future.**

This repository contains the complete **PostgreSQL** database layer for **SpendWise**, designed for seamless integration with a **Node.js (`pg`)** backend and **Docker** setup.

---

## Folder Structure

```text
feature/database/
├── 01_create_database.sql     # Creates the `spendwise_db` database
├── 02_create_tables.sql       # Creates all 8 tables, constraints & updated_at triggers
├── 03_insert_sample_data.sql  # Inserts realistic INR sample data for 4 users
├── 04_queries.sql             # Parameterized ($1, $2...) queries for Node.js (`pg`)
├── 05_indexes.sql             # Partial unique indexes & query-performance indexes
├── 06_relationships.md        # ERD, primary keys, foreign keys & cardinalities
└── README.md
```

### Core Tables (`spendwise_db`)

1. `users` — Accounts, expected monthly income, and income arrival day
2. `categories` — Shared global defaults + user-defined custom categories
3. `transactions` — Income and expense ledger with risk flags
4. `budgets` — Overall monthly and category-wise budgets with alert thresholds (zero is supported to represent a strict no-spending limit)
5. `recurring_payments` — Subscriptions and bills for leak detection & forecasting
6. `risk_alerts` — Warnings and actionable suggestions for all risk rules
7. `financial_health` — Monthly Financial Health Score (0–100) and contributing metrics
8. `savings_goals` — Personal savings targets, progress, priority, and status

See [06_relationships.md](06_relationships.md) for the complete ER diagram, primary keys, foreign keys, and referential integrity rules.

---

## Script Execution Order

For a local PostgreSQL installation, execute the SQL scripts in this order:

1. `01_create_database.sql` *(connect to default `postgres` database first)*
2. Switch connection to **`spendwise_db`**
3. `02_create_tables.sql`
4. `05_indexes.sql`
5. `03_insert_sample_data.sql`
6. `04_queries.sql` *(reference library of parameterized queries — do **not** run the whole file at once)*

For Supabase, the project database already exists. Run
`02_create_tables.sql`, `05_indexes.sql`, then optionally
`03_insert_sample_data.sql` in the Supabase SQL Editor; do not run
`01_create_database.sql`.

---

## How to Execute the SQL Scripts in VS Code

### Prerequisites
- Running **PostgreSQL** server (local install or Docker container).
- VS Code with one of the following extensions:
  - **SQLTools** (`mtxr.sqltools`) + **SQLTools PostgreSQL/Cockroach Driver** (`mtxr.sqltools-driver-pg`), **or**
  - **PostgreSQL** (`ms-ossdata.vscode-postgresql` / `cweijan.vscode-postgresql-client2`).

### Step-by-Step (SQLTools in VS Code)

1. **Create a connection to the default `postgres` database:**
   - Open the **SQLTools** icon in the VS Code Activity Bar.
   - Click **Add New Connection** → choose **PostgreSQL**.
   - Enter Host (`localhost`), Port (`5432`), Database (`postgres`), and your local PostgreSQL username/password (do **not** commit credentials to Git).
   - Click **Test Connection** → **Save Connection** → **Connect**.
2. **Create `spendwise_db`:**
   - Open `01_create_database.sql`.
   - Select the `CREATE DATABASE` block (or right-click → **Run on Active Connection**).
   - Confirm `spendwise_db` appears after refreshing your server connection.
3. **Create a connection to `spendwise_db`:**
   - Add/edit a SQLTools connection with Database set to `spendwise_db` and connect to it.
4. **Create tables, indexes, and sample data:**
   - Open `02_create_tables.sql` → **Run on Active Connection**.
   - Open `05_indexes.sql` → **Run on Active Connection**.
   - Open `03_insert_sample_data.sql` → **Run on Active Connection**.
5. **Verify row counts** by running a quick query in a new SQL scratch tab:
   ```sql
   SELECT table_name,
          (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::int AS row_count
   FROM information_schema.tables
   WHERE table_schema = 'public'
   ORDER BY table_name;
   ```
6. **Test queries from `04_queries.sql`:**
   - Because `04_queries.sql` uses `$1, $2` placeholders for Node.js `pg`, copy an individual query into a scratch tab and replace `$1, $2...` with test values (for example, `user_id = 1`, `month = 12`, `year = 2026`).

### Alternative: Terminal (`psql`)

```powershell
# 1. Create the database (prompts for password securely)
psql -U postgres -d postgres -f 01_create_database.sql

# 2. Create tables, indexes, and sample data inside spendwise_db
psql -U postgres -d spendwise_db -f 02_create_tables.sql
psql -U postgres -d spendwise_db -f 05_indexes.sql
psql -U postgres -d spendwise_db -f 03_insert_sample_data.sql
```

---

## Docker Team Integration Notes

The official `postgres` Docker image automatically creates the database specified in `POSTGRES_DB` and runs `.sql` scripts mounted in `/docker-entrypoint-initdb.d/` in alphabetical order on **first startup only** (when the volume is empty):

- Set `POSTGRES_DB=spendwise_db` and load `POSTGRES_USER` / `POSTGRES_PASSWORD` from a git-ignored `.env` file (never hardcode passwords).
- Mount the schema/seed scripts **without** `01_create_database.sql` (since `POSTGRES_DB` already creates it):
  ```yaml
  volumes:
    - ./02_create_tables.sql:/docker-entrypoint-initdb.d/02_create_tables.sql:ro
    - ./05_indexes.sql:/docker-entrypoint-initdb.d/05_indexes.sql:ro
    - ./03_insert_sample_data.sql:/docker-entrypoint-initdb.d/03_insert_sample_data.sql:ro
    - pgdata:/var/lib/postgresql/data
  ```
- Notice `05_indexes.sql` can run before `03_insert_sample_data.sql` safely because filename order runs `02` → `03` → `05` (both orders work cleanly with PostgreSQL). If you want strict `02` → `05` → `03` ordering in Docker, rename only the container mount targets (e.g. `02_create_tables.sql`, `03_indexes.sql`, `04_insert_sample_data.sql`).

---

## Node.js (`pg`) Backend Integration Notes

- **Credentials:** Read `DATABASE_URL` (or `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`) from environment variables via `.env`. Never hardcode credentials.
- **Parameterized queries:** Use the `$1, $2, ...` templates from [04_queries.sql](04_queries.sql) with `pool.query(sql, params)`.
- **`NUMERIC(12,2)` parsing:** `pg` returns PostgreSQL `NUMERIC` columns as **strings** to preserve exact decimal precision. Parse safely in JavaScript before math/chart rendering.
- **IDs:** All PKs use `INTEGER GENERATED ALWAYS AS IDENTITY`, so `pg` returns standard JavaScript numbers.
- **Timestamps:** All timestamp columns use `TIMESTAMPTZ` (stored in UTC) and serialize cleanly to ISO-8601 strings.
- **Passwords:** Supabase Auth handles account passwords. New `users` profile rows link through `auth_user_id`; `password_hash` is nullable and is not used by the app. Sample hashes in `03_insert_sample_data.sql` are placeholders only.
- **Authorization:** Always include `user_id = $1` scoping in `SELECT`, `UPDATE`, and `DELETE` queries, and verify ownership when linking optional IDs (`recurring_id`, `transaction_id`, `budget_id`).

The connected API in `feature/backend` uses Supabase Auth and these tables for
profiles, transactions, and budgets. It adds `users.auth_user_id` to link a
profile to Supabase Auth and `transactions.client_reference` to preserve
frontend transaction IDs across syncs. The schema and index scripts add these
idempotently. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `DATABASE_URL`
in `feature/backend/.env` as described in that folder's README. Do not expose
the database connection string or service-role key in the frontend.

---

## Execution Status

The application requires the SQL scripts to be executed against a PostgreSQL
instance before the API can start. Follow the setup order above and configure
the backend connection locally; do not commit database credentials.
