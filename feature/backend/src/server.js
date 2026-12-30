import "dotenv/config";
import { createServer } from "node:http";
import { Pool } from "pg";
import { AuthError, createSupabaseAuth } from "./auth.js";
import { buildAnalytics, createBudget, createTransaction, InputError, isValidMonth, updateTransaction } from "./finance.js";
import { PostgresStore } from "./store.js";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
const databaseUrl = process.env.DATABASE_URL;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required. Copy .env.example to .env and configure PostgreSQL.");
}
const pool = new Pool({ connectionString: databaseUrl });
const store = new PostgresStore(pool);
const auth = createSupabaseAuth({ url: supabaseUrl, anonKey: supabaseAnonKey });
const expenseBudgetCategories = ["food", "travel", "shopping", "education", "entertainment", "bills", "health", "other"];

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

function sendError(response, status, message) {
  sendJson(response, status, { error: message });
}

async function readJson(request) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (Buffer.byteLength(raw, "utf8") > 1_000_000) {
      throw new InputError("request body must be no larger than 1 MB");
    }
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new InputError("request body must contain valid JSON");
  }
}

function requestedMonth(url) {
  const month = url.searchParams.get("month") ?? new Date().toISOString().slice(0, 7);
  if (!isValidMonth(month)) {
    throw new InputError("month must be in YYYY-MM format");
  }
  return month;
}

async function authenticatedProfile(request) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.authorization ?? "");
  const authUser = await auth.getUser(match?.[1]);
  return store.getOrCreateUser(authUser);
}

function normalizeStateTransactions(transactions) {
  if (!Array.isArray(transactions) || transactions.length > 10000) {
    throw new InputError("transactions must be an array containing no more than 10000 entries");
  }
  const normalized = [];
  const ids = new Set();
  for (const input of transactions) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new InputError("each transaction must be a JSON object");
    }
    const id = typeof input.id === "string" ? input.id.trim() : "";
    if (!id || id.length > 100 || ids.has(id)) {
      throw new InputError("each transaction must have a unique id of at most 100 characters");
    }
    const { id: ignoredId, ...payload } = input;
    const transaction = createTransaction({ transactions: [] }, payload);
    transaction.id = id;
    ids.add(id);
    normalized.push(transaction);
  }
  return normalized;
}

function normalizeStateBudgets(budgets, month) {
  if (!budgets || typeof budgets !== "object" || Array.isArray(budgets)) {
    throw new InputError("budgets must be a JSON object");
  }
  const total = Number(budgets.total);
  if (!Number.isFinite(total) || total < 0) {
    throw new InputError("total budget must be a non-negative number");
  }
  const categories = budgets.categories ?? {};
  if (!categories || typeof categories !== "object" || Array.isArray(categories)) {
    throw new InputError("category budgets must be a JSON object");
  }

  const data = { transactions: [], budgets: [] };
  createBudget(data, { month, amount: total });
  for (const [category, value] of Object.entries(categories)) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new InputError(`budget for ${category} must be a non-negative number`);
    }
    createBudget(data, { month, category, amount });
  }
  return data.budgets;
}

const server = createServer(async (request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url, `http://${request.headers.host ?? "localhost"}`);
  const path = url.pathname;
  try {
    if (request.method === "GET" && path === "/api/health") {
      sendJson(response, 200, { status: "ok", database: "connected" });
      return;
    }

    if (request.method === "POST" && path === "/api/auth/register") {
      const session = await auth.register(await readJson(request));
      if (session.confirmationRequired) {
        sendJson(response, 202, {
          confirmationRequired: true,
          message: "Check your email to confirm your Supabase account, then log in.",
        });
        return;
      }
      const user = await store.getOrCreateUser(session.user);
      sendJson(response, 201, { ...session, user });
      return;
    }
    if (request.method === "POST" && path === "/api/auth/login") {
      const session = await auth.login(await readJson(request));
      const user = await store.getOrCreateUser(session.user);
      sendJson(response, 200, { ...session, user });
      return;
    }
    if (request.method === "POST" && path === "/api/auth/refresh") {
      const input = await readJson(request);
      const session = await auth.refresh(input?.refreshToken);
      const user = await store.getOrCreateUser(session.user);
      sendJson(response, 200, { ...session, user });
      return;
    }
    if (request.method === "POST" && path === "/api/auth/logout") {
      const match = /^Bearer\s+(.+)$/i.exec(request.headers.authorization ?? "");
      await auth.logout(match?.[1]);
      response.writeHead(204);
      response.end();
      return;
    }

    const profile = await authenticatedProfile(request);
    const userId = Number(profile.id);
    if (request.method === "GET" && path === "/api/auth/me") {
      sendJson(response, 200, { user: profile });
      return;
    }

    if (path === "/api/state" && request.method === "GET") {
      const month = requestedMonth(url);
      const data = await store.read(userId);
      const monthBudgets = data.budgets.filter((budget) => budget.month === month);
      const overall = monthBudgets.find((budget) => budget.category === null);
      const categories = monthBudgets.length > 0
        ? Object.fromEntries(expenseBudgetCategories.map((category) => [category, 0]))
        : {};
      for (const budget of monthBudgets) {
        if (budget.category !== null) categories[budget.category] = budget.amount;
      }
      sendJson(response, 200, {
        transactions: data.transactions,
        budgets: { total: overall?.amount ?? (monthBudgets.length > 0 ? 0 : 10000), categories: { ...categories } },
        currency: data.currency,
      });
      return;
    }

    if (path === "/api/state" && request.method === "PUT") {
      const input = await readJson(request);
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new InputError("request body must be a JSON object");
      }
      if (!isValidMonth(input?.month)) throw new InputError("month must be in YYYY-MM format");
      const transactions = normalizeStateTransactions(input.transactions);
      const budgets = normalizeStateBudgets(input.budgets, input.month);
      await store.update(userId, (data) => {
        data.transactions = transactions;
        data.budgets = data.budgets.filter((budget) => budget.month !== input.month).concat(budgets);
      });
      sendJson(response, 200, { saved: true });
      return;
    }

    if (path === "/api/transactions" && request.method === "GET") {
      const data = await store.read(userId);
      const month = url.searchParams.get("month");
      if (month !== null && !isValidMonth(month)) {
        throw new InputError("month must be in YYYY-MM format");
      }
      const transactions = month === null
        ? data.transactions
        : data.transactions.filter((transaction) => transaction.date.startsWith(month));
      sendJson(response, 200, { transactions });
      return;
    }

    if (path === "/api/transactions" && request.method === "POST") {
      const input = await readJson(request);
      const transaction = await store.update(userId, (data) => createTransaction(data, input));
      sendJson(response, 201, { transaction });
      return;
    }

    const transactionMatch = path.match(/^\/api\/transactions\/([^/]+)$/);
    if (transactionMatch) {
      const id = decodeURIComponent(transactionMatch[1]);
      if (request.method === "GET") {
        const data = await store.read(userId);
        const transaction = data.transactions.find((item) => item.id === id);
        if (!transaction) {
          sendError(response, 404, "transaction not found");
          return;
        }
        sendJson(response, 200, { transaction });
        return;
      }
      if (request.method === "PATCH") {
        const input = await readJson(request);
        const transaction = await store.update(userId, (data) => updateTransaction(data, id, input));
        if (!transaction) {
          sendError(response, 404, "transaction not found");
          return;
        }
        sendJson(response, 200, { transaction });
        return;
      }
      if (request.method === "DELETE") {
        const deleted = await store.update(userId, (data) => {
          const index = data.transactions.findIndex((item) => item.id === id);
          if (index === -1) return false;
          data.transactions.splice(index, 1);
          return true;
        });
        if (!deleted) {
          sendError(response, 404, "transaction not found");
          return;
        }
        response.writeHead(204);
        response.end();
        return;
      }
    }

    if (path === "/api/budgets" && request.method === "GET") {
      const month = requestedMonth(url);
      const data = await store.read(userId);
      sendJson(response, 200, { budgets: data.budgets.filter((budget) => budget.month === month) });
      return;
    }

    if (path === "/api/budgets" && request.method === "PUT") {
      const input = await readJson(request);
      const budget = await store.update(userId, (data) => createBudget(data, input));
      sendJson(response, 200, { budget });
      return;
    }

    if (path === "/api/analytics" && request.method === "GET") {
      const month = requestedMonth(url);
      const data = await store.read(userId);
      sendJson(response, 200, buildAnalytics(data, month));
      return;
    }

    sendError(response, 404, "route not found");
  } catch (error) {
    if (error instanceof InputError || error instanceof AuthError) {
      sendError(response, error.status ?? 400, error.message);
      return;
    }
    console.error("Request failed:", error);
    sendError(response, 500, "internal server error");
  }
});

async function start() {
  const result = await pool.query(
    `SELECT to_regclass('public.users') AS users_table,
            to_regclass('public.categories') AS categories_table,
            to_regclass('public.transactions') AS transactions_table,
            to_regclass('public.budgets') AS budgets_table,
            to_regclass('public.uq_transactions_user_client_reference') AS client_reference_index,
            to_regclass('public.uq_users_auth_user_id') AS auth_user_index`,
  );
  const row = result.rows[0];
  if (!row.users_table || !row.categories_table || !row.transactions_table || !row.budgets_table || !row.client_reference_index || !row.auth_user_index) {
    throw new Error("SpendWise schema is incomplete. Run database scripts 02_create_tables.sql and 05_indexes.sql before starting the API.");
  }
  server.listen(port, host, () => {
    console.log(`SpendWise API listening at http://${host}:${port}`);
  });
}

start().catch(async (error) => {
  console.error("Could not start SpendWise backend:", error.message);
  await pool.end();
  process.exitCode = 1;
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => pool.end());
  });
}
