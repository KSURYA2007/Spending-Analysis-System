import test from "node:test";
import assert from "node:assert/strict";
import { PostgresStore } from "../src/store.js";

test("loads transactions and budgets scoped to the requested database user", async () => {
  const calls = [];
  const pool = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes("FROM transactions t")) {
        return {
          rows: [{
            transaction_id: 12,
            client_reference: null,
            transaction_type: "expense",
            amount: "850.00",
            transaction_date: "2026-12-10",
            description: "Lunch",
            notes: "Campus",
            is_recurring: false,
            category_name: "Food",
          }],
        };
      }
      if (sql.includes("FROM budgets b")) {
        return {
          rows: [{
            budget_id: 3,
            budget_month: 12,
            budget_year: 2026,
            allocated_amount: "2500.00",
            category_name: null,
          }],
        };
      }
      if (sql.includes("FROM users")) {
        return {
          rows: [{
            user_id: 4,
            full_name: "Test User",
            email: "test@example.com",
            currency_code: "INR",
            created_at: new Date("2026-12-01T00:00:00Z"),
          }],
        };
      }
      throw new Error("Unexpected query");
    },
  };
  const store = new PostgresStore(pool);

  const data = await store.read(4);
  assert.equal(data.transactions[0].id, "db:12");
  assert.equal(data.transactions[0].category, "food");
  assert.equal(data.transactions[0].amount, 850);
  assert.deepEqual(data.budgets[0], {
    id: "db:3",
    month: "2026-12",
    category: null,
    amount: 2500,
  });
  assert.equal(data.currency, "INR");
  assert.ok(calls.every((call) => call.params[0] === 4));
});

test("links Supabase identities to a SpendWise profile without a local password", async () => {
  let insertedSql;
  let inserted;
  const pool = {
    async query(sql, params) {
      assert.match(sql, /ON CONFLICT \(auth_user_id\) DO UPDATE/);
      insertedSql = sql;
      inserted = params;
      return {
        rows: [{
          user_id: 8,
          full_name: "Supabase User",
          email: "supabase@example.com",
          currency_code: "INR",
          created_at: new Date("2026-12-01T00:00:00Z"),
        }],
      };
    },
  };
  const store = new PostgresStore(pool);

  const user = await store.getOrCreateUser({
    id: "5b2b174d-9a7e-4c1d-8a73-e4c52f1d1240",
    name: "Supabase User",
    email: "supabase@example.com",
  });
  assert.equal(user.id, "8");
  assert.equal(inserted[0], "5b2b174d-9a7e-4c1d-8a73-e4c52f1d1240");
  assert.deepEqual(inserted.slice(1), ["Supabase User", "supabase@example.com"]);
  assert.match(insertedSql, /password_hash\)\s+VALUES \(\$1, \$2, \$3, NULL\)/);
});

test("creates missing category rows when saving budgets", async () => {
  const calls = [];
  const client = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes("FROM transactions t")) return { rows: [] };
      if (sql.includes("FROM budgets b")) return { rows: [] };
      if (sql.includes("SELECT currency_code")) return { rows: [{ currency_code: "INR" }] };
      if (sql.includes("FROM categories") && sql.includes("ANY($2::text[])")) return { rows: [] };
      if (sql.includes("INSERT INTO categories")) return { rowCount: 1, rows: [] };
      if (sql.includes("FROM categories") && sql.includes("LOWER(category_name) = LOWER")) {
        return { rows: [{ category_id: 17 }] };
      }
      return { rowCount: 1, rows: [] };
    },
    release() {},
  };
  const store = new PostgresStore({ async connect() { return client; } });

  await store.update(4, (data) => {
    data.budgets = [{ id: "budget", month: "2026-12", category: "food", amount: 2500 }];
  });

  const insert = calls.find((call) => call.sql.includes("INSERT INTO categories"));
  assert.ok(insert);
  assert.match(insert.sql, /\$2::varchar\(60\)/);
  assert.match(insert.sql, /\$3::varchar\(10\)/);
  assert.deepEqual(insert.params, [4, "Food", "expense"]);
  assert.ok(calls.some((call) => call.sql.includes("COMMIT")));
});
