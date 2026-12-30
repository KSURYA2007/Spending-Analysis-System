import { randomUUID } from "node:crypto";

const MAX_AMOUNT = 1_000_000_000;
const transactionFields = new Set(["type", "amount", "category", "title", "note", "description", "date", "recurring"]);
const budgetFields = new Set(["month", "amount", "category"]);

export class InputError extends Error {
  constructor(message) {
    super(message);
    this.name = "InputError";
  }
}

export function isValidMonth(value) {
  return typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value) &&
    Number(value.slice(0, 4)) >= 2000 &&
    Number(value.slice(0, 4)) <= 2100;
}

export function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function assertAmount(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    throw new InputError(`amount must be a number greater than 0 and no more than ${MAX_AMOUNT}`);
  }
}

function assertBudgetAmount(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT) {
    throw new InputError(`budget amount must be from 0 to ${MAX_AMOUNT}`);
  }
}

function assertCategory(category) {
  if (typeof category !== "string" || !category.trim() || category.trim().length > 80) {
    throw new InputError("category must be a non-empty string of at most 80 characters");
  }
  return category.trim();
}

function normalizeTransaction(input, existing = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new InputError("request body must be a JSON object");
  }
  for (const field of Object.keys(input)) {
    if (!transactionFields.has(field)) {
      throw new InputError(`unsupported transaction field: ${field}`);
    }
  }
  const transaction = { ...existing, ...input };
  if (transaction.type !== "income" && transaction.type !== "expense") {
    throw new InputError('type must be "income" or "expense"');
  }
  assertAmount(transaction.amount);
  transaction.category = assertCategory(transaction.category);
  transaction.title = input.title ?? input.description ?? existing.title ?? "Transaction";
  if (typeof transaction.title !== "string" || !transaction.title.trim() || transaction.title.trim().length > 255) {
    throw new InputError("title must be a non-empty string of at most 255 characters");
  }
  transaction.title = transaction.title.trim();
  transaction.note = input.note ?? existing.note ?? "";
  if (typeof transaction.note !== "string" || transaction.note.length > 1000) {
    throw new InputError("note must be a string of at most 1000 characters");
  }
  if (transaction.date === undefined) {
    transaction.date = new Date().toISOString().slice(0, 10);
  }
  if (!isValidDate(transaction.date)) {
    throw new InputError("date must be a real date in YYYY-MM-DD format");
  }
  if (transaction.recurring === undefined) {
    transaction.recurring = false;
  }
  if (typeof transaction.recurring !== "boolean") {
    throw new InputError("recurring must be a boolean");
  }
  return transaction;
}

export function createTransaction(data, input) {
  const transaction = normalizeTransaction(input);
  transaction.id = randomUUID();
  transaction.createdAt = new Date().toISOString();
  data.transactions.push(transaction);
  return transaction;
}

export function updateTransaction(data, id, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new InputError("request body must be a JSON object");
  }
  const index = data.transactions.findIndex((transaction) => transaction.id === id);
  if (index === -1) {
    return null;
  }
  const current = data.transactions[index];
  const updated = normalizeTransaction(input, current);
  updated.id = current.id;
  updated.createdAt = current.createdAt;
  updated.updatedAt = new Date().toISOString();
  data.transactions[index] = updated;
  return updated;
}

export function createBudget(data, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new InputError("request body must be a JSON object");
  }
  for (const field of Object.keys(input)) {
    if (!budgetFields.has(field)) {
      throw new InputError(`unsupported budget field: ${field}`);
    }
  }
  const { month, amount } = input;
  if (!isValidMonth(month)) {
    throw new InputError("month must be in YYYY-MM format");
  }
  assertBudgetAmount(amount);
  const category = input.category === undefined ? null : assertCategory(input.category);
  const existing = data.budgets.find((budget) => budget.month === month && budget.category === category);
  if (existing) {
    existing.amount = amount;
    existing.updatedAt = new Date().toISOString();
    return existing;
  }
  const budget = { id: randomUUID(), month, category, amount };
  data.budgets.push(budget);
  return budget;
}

function sum(items) {
  return items.reduce((total, item) => total + item.amount, 0);
}

function monthDates(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(days).padStart(2, "0")}`, days };
}

function addAlert(alerts, type, severity, message, suggestion) {
  alerts.push({ type, severity, message, suggestion });
}

export function buildAnalytics(data, month) {
  if (!isValidMonth(month)) {
    throw new InputError("month must be in YYYY-MM format");
  }

  const { start, end, days: daysInMonth } = monthDates(month);
  const today = new Date().toISOString().slice(0, 10);
  const isCurrentMonth = month === today.slice(0, 7);
  const elapsedDays = isCurrentMonth ? Math.max(1, Number(today.slice(8, 10))) : daysInMonth;
  const monthTransactions = data.transactions.filter((item) => item.date >= start && item.date <= end);
  const expenses = monthTransactions.filter((item) => item.type === "expense");
  const incomeTransactions = monthTransactions.filter((item) => item.type === "income");
  const totalExpenses = sum(expenses);
  const totalIncome = sum(incomeTransactions);
  const availableBalance = totalIncome - totalExpenses;
  const budgets = data.budgets.filter((budget) => budget.month === month);
  const overallBudget = budgets.find((budget) => budget.category === null) ?? null;
  const categoryExpenses = new Map();
  const dailyExpenses = new Map();

  for (const expense of expenses) {
    categoryExpenses.set(expense.category, (categoryExpenses.get(expense.category) ?? 0) + expense.amount);
    dailyExpenses.set(expense.date, (dailyExpenses.get(expense.date) ?? 0) + expense.amount);
  }

  const categoryBreakdown = [...categoryExpenses.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((left, right) => right.amount - left.amount);
  const dailySpending = [...dailyExpenses.entries()]
    .map(([date, amount]) => ({ date, amount }))
    .sort((left, right) => left.date.localeCompare(right.date));
  const recurringPayments = expenses
    .filter((expense) => expense.recurring)
    .map(({ id, amount, category, title, date }) => ({ id, amount, category, title, date }));
  const alerts = [];

  if (overallBudget) {
    const utilization = overallBudget.amount === 0
      ? (totalExpenses > 0 ? Number.POSITIVE_INFINITY : 0)
      : totalExpenses / overallBudget.amount;
    if (utilization >= 1) {
      const message = overallBudget.amount === 0
        ? "You have recorded expenses against a ₹0 monthly budget."
        : "You have exceeded your monthly budget.";
      addAlert(alerts, "overspending", "high", message, "Pause non-essential spending and review your remaining expenses.");
    } else if (utilization >= 0.85) {
      addAlert(alerts, "overspending", "high", `You have used ${Math.round(utilization * 100)}% of your monthly budget.`, "Reduce non-essential spending for the rest of the month.");
    } else if (utilization >= 0.7) {
      addAlert(alerts, "overspending", "medium", `You have used ${Math.round(utilization * 100)}% of your monthly budget.`, "Check your planned expenses before spending more.");
    }
  }

  for (const budget of budgets.filter((item) => item.category !== null)) {
    const spent = categoryExpenses.get(budget.category) ?? 0;
    const utilization = budget.amount === 0
      ? (spent > 0 ? Number.POSITIVE_INFINITY : 0)
      : spent / budget.amount;
    if (utilization >= 1) {
      const message = budget.amount === 0
        ? `You recorded ${budget.category} spending against a ₹0 category budget.`
        : `You have exceeded your ${budget.category} budget.`;
      addAlert(alerts, "category_budget", "high", message, `Limit further ${budget.category.toLowerCase()} spending this month.`);
    } else if (utilization >= 0.85) {
      addAlert(alerts, "category_budget", "medium", `You have used ${Math.round(utilization * 100)}% of your ${budget.category} budget.`, `Review remaining ${budget.category.toLowerCase()} expenses.`);
    }
  }

  for (const [category, amount] of categoryExpenses) {
    const historyStartDate = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 4, 1))
      .toISOString()
      .slice(0, 10);
    const history = data.transactions.filter((item) =>
      item.type === "expense" &&
      item.category.toLowerCase() === category.toLowerCase() &&
      item.date < start &&
      item.date >= historyStartDate,
    );
    const historicalMonthlyTotals = new Map();
    for (const transaction of history) {
      const historicalMonth = transaction.date.slice(0, 7);
      historicalMonthlyTotals.set(
        historicalMonth,
        (historicalMonthlyTotals.get(historicalMonth) ?? 0) + transaction.amount,
      );
    }
    const average = history.length >= 3
      ? [...historicalMonthlyTotals.values()].reduce((total, value) => total + value, 0) / 3
      : 0;
    if (average > 0 && amount > average * 2.5 && amount >= 500) {
      addAlert(alerts, "unusual_spending", "medium", `${category} spending is unusually high compared with recent transactions.`, "Review recent purchases in this category.");
    }
  }

  const mostSpentCategory = categoryBreakdown[0];
  if (expenses.length >= 5 && mostSpentCategory && mostSpentCategory.amount / totalExpenses >= 0.4) {
    addAlert(alerts, "spending_pattern", "low", `${mostSpentCategory.category} makes up a large share of your spending.`, "Check whether this category needs a spending limit.");
  }

  if (isCurrentMonth && totalIncome > 0 && elapsedDays < daysInMonth) {
    const averageDailyExpense = totalExpenses / elapsedDays;
    const daysRemaining = daysInMonth - elapsedDays;
    if (availableBalance >= 0 && averageDailyExpense * daysRemaining > availableBalance) {
      addAlert(alerts, "balance_exhaustion", "high", "At your current pace, your recorded balance may run out before month end.", "Lower your daily spending and review upcoming payments.");
    }
    if (expenses.some((expense) => expense.amount >= totalIncome * 0.25)) {
      addAlert(alerts, "impulse_purchase", "medium", "A single purchase used at least 25% of this month's recorded income.", "Consider whether large purchases fit your plan before making them.");
    }
  }

  if (recurringPayments.length > 0) {
    addAlert(alerts, "recurring_payment", "low", "You have recurring payments recorded this month.", "Review these payments to make sure each subscription is still needed.");
  }

  const score = calculateHealthScore({
    totalIncome,
    totalExpenses,
    availableBalance,
    overallBudget,
    dailyExpenses,
    daysInMonth,
    alerts,
  });

  return {
    month,
    totalIncome,
    totalExpenses,
    availableBalance,
    budget: overallBudget,
    categoryBudgets: budgets.filter((item) => item.category !== null),
    categoryBreakdown,
    dailySpending,
    recurringPayments,
    financialHealthScore: score,
    alerts,
  };
}

function calculateHealthScore({ totalIncome, totalExpenses, availableBalance, overallBudget, dailyExpenses, daysInMonth, alerts }) {
  if (totalIncome === 0 && totalExpenses === 0) {
    return null;
  }

  let penalty = 0;
  if (overallBudget) {
    const utilization = overallBudget.amount === 0
      ? (totalExpenses > 0 ? Number.POSITIVE_INFINITY : 0)
      : totalExpenses / overallBudget.amount;
    penalty += Math.min(30, Math.max(0, (utilization - 0.5) * 40));
  }
  if (totalIncome > 0) {
    const savingsRate = (totalIncome - totalExpenses) / totalIncome;
    penalty += savingsRate >= 0.2 ? 0 : Math.min(30, (0.2 - savingsRate) * 75);
  }
  if (availableBalance < 0) {
    penalty += 20;
  }
  penalty += Math.min(20, alerts.filter((alert) => alert.type === "unusual_spending").length * 10);

  const dailyAmounts = [...dailyExpenses.values()];
  if (dailyAmounts.length >= 4) {
    const average = dailyAmounts.reduce((total, amount) => total + amount, 0) / dailyAmounts.length;
    const variance = dailyAmounts.reduce((total, amount) => total + (amount - average) ** 2, 0) / dailyAmounts.length;
    if (average > 0 && Math.sqrt(variance) / average > 1) {
      penalty += 10;
    }
  }
  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}
