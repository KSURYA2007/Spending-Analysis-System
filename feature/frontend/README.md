# SpendWise frontend

The vanilla JavaScript frontend loads transactions and monthly budgets from the
authenticated Node.js API; PostgreSQL is the source of truth for account data.

## Run

1. Configure and start the backend using
   [feature/backend/README.md](../backend/README.md).
2. Open `index.html` with VS Code Live Server (or another HTTP static server).
   The frontend calls `http://127.0.0.1:3000/api` by default.
3. Sign up or log in. Transactions and budgets are saved to the signed-in
   PostgreSQL account. Quick Explore and the bank profile are demo-only.

Owner: Rethick
