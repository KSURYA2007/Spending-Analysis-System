import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildAnalytics, createBudget, createTransaction, InputError, isValidMonth, updateTransaction } from "./finance.js";
import { JsonStore } from "./store.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
const dataFile = resolve(process.env.DATA_FILE ?? resolve(root, "data", "finance.json"));
const store = new JsonStore(dataFile);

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

const server = createServer(async (request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url, `http://${request.headers.host ?? "localhost"}`);
  const path = url.pathname;
  try {
    if (request.method === "GET" && path === "/api/health") {
      sendJson(response, 200, { status: "ok" });
      return;
    }

    if (path === "/api/transactions" && request.method === "GET") {
      const data = await store.read();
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
      const transaction = await store.update((data) => createTransaction(data, input));
      sendJson(response, 201, { transaction });
      return;
    }

    const transactionMatch = path.match(/^\/api\/transactions\/([^/]+)$/);
    if (transactionMatch) {
      const id = decodeURIComponent(transactionMatch[1]);
      if (request.method === "GET") {
        const data = await store.read();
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
        const transaction = await store.update((data) => updateTransaction(data, id, input));
        if (!transaction) {
          sendError(response, 404, "transaction not found");
          return;
        }
        sendJson(response, 200, { transaction });
        return;
      }
      if (request.method === "DELETE") {
        const deleted = await store.update((data) => {
          const index = data.transactions.findIndex((item) => item.id === id);
          if (index === -1) {
            return false;
          }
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
      const data = await store.read();
      sendJson(response, 200, {
        budgets: data.budgets.filter((budget) => budget.month === month),
      });
      return;
    }

    if (path === "/api/budgets" && request.method === "PUT") {
      const input = await readJson(request);
      const budget = await store.update((data) => createBudget(data, input));
      sendJson(response, 200, { budget });
      return;
    }

    if (path === "/api/analytics" && request.method === "GET") {
      const month = requestedMonth(url);
      const data = await store.read();
      sendJson(response, 200, buildAnalytics(data, month));
      return;
    }

    sendError(response, 404, "route not found");
  } catch (error) {
    if (error instanceof InputError) {
      sendError(response, 400, error.message);
      return;
    }
    console.error("Request failed:", error);
    sendError(response, 500, "internal server error");
  }
});

server.listen(port, host, () => {
  console.log(`SpendWise backend listening at http://${host}:${port}`);
});
