# SpendWise backend

A dependency-free Node.js REST API for transaction management, monthly budgets,
financial analytics, and rule-based risk alerts. Data is persisted in
`feature/backend/data/finance.json` when the server runs.

## Run

Requires Node.js 20 or newer.

```powershell
cd feature\backend
npm start
```

The API listens on `http://127.0.0.1:3000` by default. Set `PORT`, `HOST`, or
`DATA_FILE` to override the port, bind address, or JSON data file.

Run the backend tests with `npm test`.

## API

All responses use JSON except successful deletes (`204 No Content`).

- `GET /api/health`
- `GET /api/transactions?month=YYYY-MM`
- `POST /api/transactions` with `type`, `amount`, `category`, and optional
  `description`, `date` (`YYYY-MM-DD`), and `recurring`
- `GET /api/transactions/:id`
- `PATCH /api/transactions/:id`
- `DELETE /api/transactions/:id`
- `GET /api/budgets?month=YYYY-MM`
- `PUT /api/budgets` with `month`, `amount`, and optional `category`
  (omit `category` for the overall monthly budget)
- `GET /api/analytics?month=YYYY-MM`

Transactions use `type: "income"` or `type: "expense"`. Analytics include
income, expenses, available balance, category and daily totals, recurring
payments, a 0–100 financial health score, and risk alerts. Alerts are
rule-based; they are informational estimates, not financial advice.

The API binds to localhost by default and does not include user
authentication. Do not expose it to an untrusted network.
