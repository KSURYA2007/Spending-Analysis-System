import test from "node:test";
import assert from "node:assert/strict";
import { buildAnalytics, createBudget, createTransaction, updateTransaction } from "../src/finance.js";

function testData() {
  return { transactions: [], budgets: [] };
}

test("creates, updates, and validates transactions", () => {
  const data = testData();
  const transaction = createTransaction(data, {
    type: "expense",
    amount: 125,
    category: " Food ",
    date: "2026-12-01",
  });
  assert.equal(transaction.category, "Food");
  assert.equal(transaction.recurring, false);
  assert.equal(updateTransaction(data, transaction.id, { amount: 150 }).amount, 150);
  assert.throws(() => createTransaction(data, {
    type: "expense",
    amount: -1,
    category: "Food",
    date: "2026-12-01",
  }), /amount must be/);
  assert.throws(() => updateTransaction(data, transaction.id, { id: "replacement" }), /unsupported transaction field/);
});

test("upserts monthly and category budgets", () => {
  const data = testData();
  const first = createBudget(data, { month: "2026-12", amount: 10000 });
  const updated = createBudget(data, { month: "2026-12", amount: 12000 });
  createBudget(data, { month: "2026-12", category: "Food", amount: 3000 });
  assert.equal(data.budgets.length, 2);
  assert.equal(first.id, updated.id);
  assert.equal(updated.amount, 12000);
});

test("supports a zero budget and flags any spending against it", () => {
  const data = testData();
  createTransaction(data, {
    type: "expense",
    amount: 1,
    category: "Food",
    date: "2026-12-01",
  });
  createBudget(data, { month: "2026-12", amount: 0 });

  const result = buildAnalytics(data, "2026-12");
  assert.ok(result.alerts.some((alert) => alert.type === "overspending"));
  assert.ok(result.financialHealthScore >= 0);
});

test("analytics reports budget use and expected balance exhaustion", () => {
  const data = testData();
  data.transactions.push(
    { id: "income", type: "income", amount: 12000, category: "Salary", date: "2026-12-01", recurring: false },
    { id: "food1", type: "expense", amount: 5000, category: "Food", date: "2026-12-02", recurring: false },
    { id: "food2", type: "expense", amount: 3500, category: "Food", date: "2026-12-03", recurring: false },
  );
  data.budgets.push({ id: "budget", month: "2026-12", category: null, amount: 10000 });

  const result = buildAnalytics(data, "2026-12");
  assert.equal(result.totalIncome, 12000);
  assert.equal(result.totalExpenses, 8500);
  assert.equal(result.availableBalance, 3500);
  assert.ok(result.alerts.some((alert) => alert.type === "overspending" || alert.type === "balance_exhaustion"));
  assert.equal(result.financialHealthScore >= 0 && result.financialHealthScore <= 100, true);
});

test("returns no health score when there is no financial activity", () => {
  assert.equal(buildAnalytics(testData(), "2026-12").financialHealthScore, null);
});
