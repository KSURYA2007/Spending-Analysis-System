import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";

const frontendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sandbox = { console, setTimeout, clearTimeout };
sandbox.window = sandbox;
vm.createContext(sandbox);

for (const file of ["constants.js", "utils.js", "analytics.js", "risk-engine.js", "ui-components.js"]) {
  const path = join(frontendRoot, "js", file);
  vm.runInContext(readFileSync(path, "utf8"), sandbox, { filename: path });
}

test("dashboard shows zero liquid headroom for a negative balance", () => {
  const html = sandbox.SW.ui.renderLiquidBalance({
    balance: -2000,
    income: 0,
    expenses: 2000,
    budgetTotal: 10000,
    budgetUsedPct: 20,
  });

  assert.match(html, /Liquid Headroom<\/span>\s*<strong[^>]*>0%<\/strong>/);
  assert.match(html, /Budget Used<\/span>\s*<strong[^>]*>20%<\/strong>/);
});

test("dashboard does not label a missing budget as zero percent used", () => {
  const html = sandbox.SW.ui.renderLiquidBalance({
    balance: -2000,
    income: 0,
    expenses: 2000,
    budgetTotal: 0,
    budgetUsedPct: 0,
  });

  assert.match(html, /Budget Used<\/span>\s*<strong[^>]*>No budget<\/strong>/);
});

test("dashboard preserves small nonzero budget usage instead of rounding it to zero", () => {
  const html = sandbox.SW.ui.renderLiquidBalance({
    balance: 998000,
    income: 1000000,
    expenses: 2000,
    budgetTotal: 1000000,
  });

  assert.match(html, /Budget Used<\/span>\s*<strong[^>]*>0\.2%<\/strong>/);
});

test("health score treats fewer than two expenses as insufficient consistency data", () => {
  const result = sandbox.SW.risk.analyze(
    [{ id: "one-expense", type: "expense", amount: 2000, category: "food", date: "2026-12-01", recurring: false }],
    { total: 10000, categories: {} },
    "2026-12",
  );
  const consistency = result.healthScore.factors.find((factor) => factor.id === "spending_consistency");

  assert.equal(consistency.score, 7.5);
  assert.equal(consistency.valueText, "Insufficient data");
});
