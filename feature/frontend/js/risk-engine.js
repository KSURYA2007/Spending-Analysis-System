/**
 * SpendWise — Smart Financial Risk Detection Engine & Health Score Calculator
 * Implements all 6 PRD detectors with transparent plain-English reasons and evidence.
 * Classic IIFE module attached to window.SW.risk
 */
(function (root) {
  'use strict';

  var SW = (root.SW = root.SW || {});
  var constants = SW.constants;
  var utils = SW.utils;
  var analytics = SW.analytics;

  var RULE_LABELS = {
    overspending: 'Overspending Detection',
    unusual_expense: 'Unusual Expense Detection',
    spending_pattern: 'Spending Pattern Detection',
    balance_exhaustion: 'Balance Exhaustion Prediction',
    impulse_purchase: 'Impulse Purchase Risk',
    subscription_leak: 'Subscription Leak Detection',
    info: 'Getting Started'
  };

  function getGradeInfo(score) {
    if (score >= 80) return { grade: 'A', label: 'Healthy', color: '#10b981' };
    if (score >= 65) return { grade: 'B', label: 'Stable', color: '#34d399' };
    if (score >= 50) return { grade: 'C', label: 'Caution', color: '#f59e0b' };
    if (score >= 35) return { grade: 'D', label: 'At Risk', color: '#f97316' };
    return { grade: 'F', label: 'Critical', color: '#ef4444' };
  }

  function linearScale(value, x0, y0, x1, y1) {
    if (x1 === x0) return y0;
    var t = (value - x0) / (x1 - x0);
    t = utils.clamp(t, 0, 1);
    return y0 + t * (y1 - y0);
  }

  function buildEmptyResult(mk) {
    return {
      monthKey: mk,
      alerts: [
        {
          id: 'info-no-data',
          ruleId: 'info',
          ruleLabel: RULE_LABELS.info,
          severity: 'info',
          title: 'Add transactions or load Demo Mode',
          description: 'SpendWise needs income and expense records in ' + utils.formatMonthLabel(mk) + ' to detect risks and compute your Financial Health Score.',
          reason: 'No transactions were found for the selected month.',
          evidence: [
            { label: 'Transactions', value: '0' },
            { label: 'Month', value: utils.formatMonthLabel(mk) }
          ],
          suggestion: 'Click "+ Add Transaction" to record your first entry, or click "Load Demo Data" in the sidebar to preview all 6 risk detectors instantly.',
          isEstimate: false,
          metricValue: 0,
          dismissed: false
        }
      ],
      healthScore: {
        score: 0,
        hasData: false,
        isEmpty: true,
        grade: '—',
        label: 'No Data',
        color: '#94a3b8',
        factors: [
          { id: 'budget_utilisation', label: 'Budget Utilisation', weight: 25, score: 0, maxScore: 25, valueText: '—', detail: 'Add transactions to measure budget usage.' },
          { id: 'savings_rate', label: 'Savings Percentage', weight: 25, score: 0, maxScore: 25, valueText: '—', detail: 'Add income and expenses to measure savings rate.' },
          { id: 'spending_consistency', label: 'Spending Consistency', weight: 15, score: 0, maxScore: 15, valueText: '—', detail: 'Requires daily expense history.' },
          { id: 'unusual_expenses', label: 'Unusual Expenses', weight: 15, score: 0, maxScore: 15, valueText: '—', detail: 'No anomalies evaluated yet.' },
          { id: 'remaining_balance', label: 'Remaining Balance', weight: 20, score: 0, maxScore: 20, valueText: '—', detail: 'Add income to evaluate remaining runway.' }
        ]
      },
      summary: {
        criticalCount: 0,
        highCount: 0,
        mediumCount: 0,
        lowCount: 0,
        infoCount: 1,
        totalActive: 0
      }
    };
  }

  function detectOverspending(summary, categories) {
    var alerts = [];

    // Overall budget check
    if (summary.budgetTotal > 0 && summary.expenses > 0) {
      var pct = summary.budgetUsedPct;
      if (pct >= 100) {
        var overAmt = summary.expenses - summary.budgetTotal;
        alerts.push({
          id: 'overspending-total',
          ruleId: 'overspending',
          ruleLabel: RULE_LABELS.overspending,
          severity: 'critical',
          title: 'Monthly Budget Exceeded (' + utils.round(pct, 0) + '%)',
          description: 'Total spending of ' + utils.formatCurrency(summary.expenses) + ' has passed your ' + utils.formatCurrency(summary.budgetTotal) + ' monthly budget by ' + utils.formatCurrency(overAmt) + '.',
          reason: 'Triggered because overall expenses reached ' + utils.round(pct, 1) + '% of your monthly budget (critical threshold: 100%).',
          evidence: [
            { label: 'Spent', value: utils.formatCurrency(summary.expenses) },
            { label: 'Budget', value: utils.formatCurrency(summary.budgetTotal) },
            { label: 'Over By', value: utils.formatCurrency(overAmt) },
            { label: 'Used', value: utils.round(pct, 1) + '%' }
          ],
          suggestion: 'Pause non-essential spending for the rest of the month and adjust discretionary category limits in Budgets.',
          isEstimate: false,
          metricValue: pct
        });
      } else if (pct >= 80) {
        alerts.push({
          id: 'overspending-total',
          ruleId: 'overspending',
          ruleLabel: RULE_LABELS.overspending,
          severity: 'high',
          title: 'High Monthly Budget Usage (' + utils.round(pct, 0) + '%)',
          description: 'You have already used ' + utils.round(pct, 1) + '% of your monthly budget, leaving only ' + utils.formatCurrency(summary.budgetRemaining) + ' for the rest of ' + utils.formatMonthLabel(summary.monthKey) + '.',
          reason: 'Triggered because overall expenses reached ' + utils.round(pct, 1) + '% of your monthly budget (high-risk threshold: 80%).',
          evidence: [
            { label: 'Spent', value: utils.formatCurrency(summary.expenses) },
            { label: 'Budget', value: utils.formatCurrency(summary.budgetTotal) },
            { label: 'Remaining', value: utils.formatCurrency(summary.budgetRemaining) },
            { label: 'Days Left', value: String(summary.remainingDays) }
          ],
          suggestion: 'Restrict remaining purchases to essentials only and test cutbacks in the What-If Simulator.',
          isEstimate: false,
          metricValue: pct
        });
      } else if (pct >= 65 && summary.isCurrentMonth && summary.daysInMonth > 0 && (summary.elapsedDays / summary.daysInMonth) <= 0.6) {
        alerts.push({
          id: 'overspending-pace',
          ruleId: 'overspending',
          ruleLabel: RULE_LABELS.overspending,
          severity: 'medium',
          title: 'Budget Burning Faster Than Time Elapsed',
          description: 'You have spent ' + utils.round(pct, 1) + '% of your budget with only ' + utils.round((summary.elapsedDays / summary.daysInMonth) * 100, 0) + '% of the month gone.',
          reason: 'Triggered because budget usage (' + utils.round(pct, 1) + '%) is significantly ahead of calendar pace.',
          evidence: [
            { label: 'Budget Used', value: utils.round(pct, 1) + '%' },
            { label: 'Month Elapsed', value: utils.round((summary.elapsedDays / summary.daysInMonth) * 100, 0) + '%' },
            { label: 'Remaining Budget', value: utils.formatCurrency(summary.budgetRemaining) }
          ],
          suggestion: 'Slow down variable spending over the next week to stay comfortably inside your target.',
          isEstimate: false,
          metricValue: pct
        });
      }
    }

    // Per-category budget checks
    for (var i = 0; i < categories.length; i++) {
      var cat = categories[i];
      if (cat.budget <= 0 || cat.spent <= 0) continue;
      if (cat.budgetUsedPct >= 100) {
        var catOver = cat.spent - cat.budget;
        alerts.push({
          id: 'overspending-cat-' + cat.id,
          ruleId: 'overspending',
          ruleLabel: RULE_LABELS.overspending,
          severity: cat.budgetUsedPct >= 150 ? 'critical' : 'high',
          title: cat.label + ' Budget Exceeded (' + utils.round(cat.budgetUsedPct, 0) + '%)',
          description: 'Spent ' + utils.formatCurrency(cat.spent) + ' vs a ' + utils.formatCurrency(cat.budget) + ' cap (' + utils.formatCurrency(catOver) + ' over).',
          reason: 'Triggered because ' + cat.label + ' expenses crossed 100% of the assigned category budget (' + utils.round(cat.budgetUsedPct, 1) + '%).',
          evidence: [
            { label: 'Category Spent', value: utils.formatCurrency(cat.spent) },
            { label: 'Category Cap', value: utils.formatCurrency(cat.budget) },
            { label: 'Over By', value: utils.formatCurrency(catOver) }
          ],
          suggestion: 'Freeze additional ' + cat.label.toLowerCase() + ' spending this month or rebalance budget caps.',
          isEstimate: false,
          category: cat.id,
          metricValue: cat.budgetUsedPct
        });
      } else if (cat.budgetUsedPct >= 85) {
        alerts.push({
          id: 'overspending-cat-' + cat.id,
          ruleId: 'overspending',
          ruleLabel: RULE_LABELS.overspending,
          severity: 'medium',
          title: cat.label + ' Nearly Exhausted (' + utils.round(cat.budgetUsedPct, 0) + '%)',
          description: 'Only ' + utils.formatCurrency(cat.budget - cat.spent) + ' left in your ' + cat.label + ' budget.',
          reason: 'Triggered because ' + cat.label + ' reached ' + utils.round(cat.budgetUsedPct, 1) + '% of its cap (warning threshold: 85%).',
          evidence: [
            { label: 'Category Spent', value: utils.formatCurrency(cat.spent) },
            { label: 'Category Cap', value: utils.formatCurrency(cat.budget) },
            { label: 'Left', value: utils.formatCurrency(cat.budget - cat.spent) }
          ],
          suggestion: 'Plan the remaining days carefully so ' + cat.label.toLowerCase() + ' does not spill over.',
          isEstimate: false,
          category: cat.id,
          metricValue: cat.budgetUsedPct
        });
      }
    }

    return alerts;
  }

  function detectUnusualExpenses(allTxs, mk, summary, categories) {
    var alerts = [];

    // Gather up to 3 previous months that have expense activity
    var priorMonths = [];
    for (var offset = 1; offset <= 3; offset++) {
      var pm = utils.prevMonthKey(mk, offset);
      var pmTxs = analytics.filterByMonth(allTxs, pm);
      var pmExp = 0;
      for (var t = 0; t < pmTxs.length; t++) {
        if (pmTxs[t].type === 'expense') pmExp += utils.safeNum(pmTxs[t].amount, 0);
      }
      if (pmExp > 0) {
        priorMonths.push({
          monthKey: pm,
          expenses: pmExp,
          dailyAvg: pmExp / utils.daysInMonth(pm),
          categories: analytics.getCategoryBreakdown(allTxs, pm, constants.DEFAULT_BUDGETS)
        });
      }
    }

    if (priorMonths.length === 0) return alerts;

    var avgPriorDaily = priorMonths.reduce(function (acc, m) { return acc + m.dailyAvg; }, 0) / priorMonths.length;
    var avgPriorTotal = priorMonths.reduce(function (acc, m) { return acc + m.expenses; }, 0) / priorMonths.length;

    // Overall daily spending jump check
    if (avgPriorDaily > 0 && summary.dailyAvgSpend > 0) {
      var dailyJumpPct = ((summary.dailyAvgSpend - avgPriorDaily) / avgPriorDaily) * 100;
      if (dailyJumpPct >= 30) {
        alerts.push({
          id: 'unusual-daily-rate',
          ruleId: 'unusual_expense',
          ruleLabel: RULE_LABELS.unusual_expense,
          severity: dailyJumpPct >= 65 ? 'high' : 'medium',
          title: 'Daily Spending Up ' + utils.round(dailyJumpPct, 0) + '% vs Recent Months',
          description: 'Your current daily burn of ' + utils.formatCurrency(summary.dailyAvgSpend) + '/day is well above your prior ' + priorMonths.length + '-month baseline of ' + utils.formatCurrency(avgPriorDaily) + '/day.',
          reason: 'Triggered because average daily spending jumped ' + utils.round(dailyJumpPct, 1) + '% compared with your previous ' + priorMonths.length + ' active month(s) (threshold: +30%).',
          evidence: [
            { label: 'Current / Day', value: utils.formatCurrency(summary.dailyAvgSpend) },
            { label: 'Baseline / Day', value: utils.formatCurrency(avgPriorDaily) },
            { label: 'Increase', value: '+' + utils.round(dailyJumpPct, 0) + '%' },
            { label: 'Prior Avg Total', value: utils.formatCurrency(avgPriorTotal) }
          ],
          suggestion: 'Review recent high-value transactions and compare category spikes below to identify what changed.',
          isEstimate: false,
          metricValue: dailyJumpPct
        });
      }
    }

    // Category-level spike checks
    for (var ci = 0; ci < categories.length; ci++) {
      var cat = categories[ci];
      if (cat.spent < 300) continue;

      var priorCatSum = 0;
      for (var pmIdx = 0; pmIdx < priorMonths.length; pmIdx++) {
        var list = priorMonths[pmIdx].categories;
        for (var j = 0; j < list.length; j++) {
          if (list[j].id === cat.id) {
            priorCatSum += list[j].spent;
            break;
          }
        }
      }
      var priorCatAvg = priorCatSum / priorMonths.length;
      if (priorCatAvg < 200) continue;

      var diff = cat.spent - priorCatAvg;
      var jumpPct = (diff / priorCatAvg) * 100;
      if (jumpPct >= 30 && diff >= 200) {
        alerts.push({
          id: 'unusual-cat-' + cat.id,
          ruleId: 'unusual_expense',
          ruleLabel: RULE_LABELS.unusual_expense,
          severity: jumpPct >= 100 ? 'high' : 'medium',
          title: cat.label + ' Spending Spiked +' + utils.round(jumpPct, 0) + '%',
          description: 'You spent ' + utils.formatCurrency(cat.spent) + ' on ' + cat.label + ' this month vs an average of ' + utils.formatCurrency(priorCatAvg) + ' in the previous ' + priorMonths.length + ' month(s).',
          reason: 'Triggered because ' + cat.label + ' exceeded your historical monthly average by ' + utils.round(jumpPct, 1) + '% (+' + utils.formatCurrency(diff) + ', threshold: +30%).',
          evidence: [
            { label: 'This Month', value: utils.formatCurrency(cat.spent) },
            { label: 'Prior Avg', value: utils.formatCurrency(priorCatAvg) },
            { label: 'Spike', value: '+' + utils.round(jumpPct, 0) + '%' },
            { label: 'Months Compared', value: String(priorMonths.length) }
          ],
          suggestion: 'Inspect your ' + cat.label.toLowerCase() + ' transactions to separate one-time necessities from avoidable splurges.',
          isEstimate: false,
          category: cat.id,
          metricValue: jumpPct
        });
      }
    }

    return alerts;
  }

  function detectSpendingPatterns(monthTxs, summary, categories) {
    var alerts = [];
    if (summary.expenses < 500) return alerts;

    // 1. Single category concentration > 35% of expenses
    if (categories.length > 0 && categories[0].pctOfTotal > 35) {
      var top = categories[0];
      alerts.push({
        id: 'pattern-concentration-' + top.id,
        ruleId: 'spending_pattern',
        ruleLabel: RULE_LABELS.spending_pattern,
        severity: top.pctOfTotal > 50 ? 'high' : 'medium',
        title: top.label + ' Accounts for ' + utils.round(top.pctOfTotal, 0) + '% of Total Spending',
        description: utils.formatCurrency(top.spent) + ' out of ' + utils.formatCurrency(summary.expenses) + ' went into a single category.',
        reason: 'Triggered because one category exceeds 35% of total monthly expenses (' + utils.round(top.pctOfTotal, 1) + '%).',
        evidence: [
          { label: 'Top Category', value: top.label },
          { label: 'Share', value: utils.round(top.pctOfTotal, 1) + '%' },
          { label: 'Spent', value: utils.formatCurrency(top.spent) }
        ],
        suggestion: 'High concentration raises overspending risk — consider trimming ' + top.label.toLowerCase() + ' purchases first.',
        isEstimate: false,
        category: top.id,
        metricValue: top.pctOfTotal
      });
    }

    // 2. Frequent small discretionary purchases (>= 5 transactions <= ₹500)
    var smallCats = { food: true, shopping: true, entertainment: true, other: true };
    var smallTxs = monthTxs.filter(function (tx) {
      return tx.type === 'expense' && smallCats[tx.category] && tx.amount <= 500;
    });

    if (smallTxs.length >= 5) {
      var smallTotal = smallTxs.reduce(function (acc, tx) { return acc + utils.safeNum(tx.amount, 0); }, 0);
      var sharePct = summary.expenses > 0 ? (smallTotal / summary.expenses) * 100 : 0;
      alerts.push({
        id: 'pattern-frequent-small',
        ruleId: 'spending_pattern',
        ruleLabel: RULE_LABELS.spending_pattern,
        severity: smallTxs.length >= 10 || sharePct >= 25 ? 'high' : 'medium',
        title: smallTxs.length + ' Frequent Small Purchases Totaling ' + utils.formatCurrency(smallTotal),
        description: 'Small everyday spends under ₹500 (cafés, snacks, games, quick buys) quietly added up to ' + utils.round(sharePct, 1) + '% of your monthly expenses.',
        reason: 'Triggered because ' + smallTxs.length + ' small discretionary expenses (≤ ₹500 each) occurred this month (threshold: 5 purchases).',
        evidence: [
          { label: 'Purchases', value: String(smallTxs.length) },
          { label: 'Combined Total', value: utils.formatCurrency(smallTotal) },
          { label: 'Share of Spend', value: utils.round(sharePct, 1) + '%' },
          { label: 'Avg Purchase', value: utils.formatCurrency(smallTotal / smallTxs.length) }
        ],
        suggestion: 'Set a weekly pocket-money cap for small treats and batch outings to stop silent budget leaks.',
        isEstimate: false,
        txIds: smallTxs.map(function (tx) { return tx.id; }),
        metricValue: smallTxs.length
      });
    }

    return alerts;
  }

  function detectBalanceExhaustion(summary) {
    var alerts = [];
    if (summary.expenses <= 0 && summary.income <= 0) return alerts;

    if (summary.balance <= 0 && summary.expenses > 0) {
      alerts.push({
        id: 'exhaustion-depleted',
        ruleId: 'balance_exhaustion',
        ruleLabel: RULE_LABELS.balance_exhaustion,
        severity: 'critical',
        title: 'Available Balance Exhausted',
        description: 'Expenses (' + utils.formatCurrency(summary.expenses) + ') have reached or exceeded your income (' + utils.formatCurrency(summary.income) + ') for ' + utils.formatMonthLabel(summary.monthKey) + '.',
        reason: 'Triggered because remaining balance is ' + utils.formatCurrency(summary.balance) + ' (at or below ₹0).',
        evidence: [
          { label: 'Income', value: utils.formatCurrency(summary.income) },
          { label: 'Expenses', value: utils.formatCurrency(summary.expenses) },
          { label: 'Balance', value: utils.formatCurrency(summary.balance) }
        ],
        suggestion: 'Halt discretionary spending immediately and avoid borrowing before your next income arrives.',
        isEstimate: true,
        metricValue: 0
      });
      return alerts;
    }

    // Forecast only for the active current month
    if (!summary.isCurrentMonth || summary.dailyAvgSpend <= 0 || summary.daysUntilExhaustion === null) {
      return alerts;
    }

    var daysLeft = summary.daysUntilExhaustion;
    var remDays = summary.remainingDays;

    if (remDays > 0 && daysLeft < remDays) {
      var exhDate = utils.parseIsoDateLocal(utils.todayIso());
      exhDate.setDate(exhDate.getDate() + Math.max(0, Math.floor(daysLeft)));
      alerts.push({
        id: 'exhaustion-forecast',
        ruleId: 'balance_exhaustion',
        ruleLabel: RULE_LABELS.balance_exhaustion,
        severity: daysLeft <= 7 ? 'critical' : 'high',
        title: 'Balance May Run Out in ~' + utils.round(daysLeft, 1) + ' Days',
        description: 'At your current burn rate of ' + utils.formatCurrency(summary.dailyAvgSpend) + '/day, your ' + utils.formatCurrency(summary.balance) + ' balance could run out around ' + utils.formatDate(utils.formatIsoLocal(exhDate)) + ' — before month end.',
        reason: 'Estimated from remaining balance ÷ daily average spend (' + utils.round(daysLeft, 1) + ' days runway vs ' + remDays + ' days remaining in month).',
        evidence: [
          { label: 'Remaining Balance', value: utils.formatCurrency(summary.balance) },
          { label: 'Daily Burn Rate', value: utils.formatCurrency(summary.dailyAvgSpend) + '/day' },
          { label: 'Est. Runway', value: utils.round(daysLeft, 1) + ' days' },
          { label: 'Month Days Left', value: remDays + ' days' }
        ],
        suggestion: 'Cut daily spending to under ' + utils.formatCurrency(summary.balance / Math.max(1, remDays)) + '/day to last until the end of the month.',
        isEstimate: true,
        metricValue: daysLeft
      });
    } else if (daysLeft <= 14) {
      var nextExhDate = utils.parseIsoDateLocal(utils.todayIso());
      nextExhDate.setDate(nextExhDate.getDate() + Math.max(0, Math.floor(daysLeft)));
      alerts.push({
        id: 'exhaustion-forecast',
        ruleId: 'balance_exhaustion',
        ruleLabel: RULE_LABELS.balance_exhaustion,
        severity: daysLeft <= 10 ? 'high' : 'medium',
        title: 'Short Runway: ~' + utils.round(daysLeft, 1) + ' Days of Balance Left',
        description: 'Even though the month is nearly over, at ' + utils.formatCurrency(summary.dailyAvgSpend) + '/day your remaining ' + utils.formatCurrency(summary.balance) + ' may run out around ' + utils.formatDate(utils.formatIsoLocal(nextExhDate)) + ' if your next income is delayed.',
        reason: 'Estimated next-cycle runway is ' + utils.round(daysLeft, 1) + ' days (warning threshold: ≤ 14 days at current burn rate).',
        evidence: [
          { label: 'Remaining Balance', value: utils.formatCurrency(summary.balance) },
          { label: 'Daily Burn Rate', value: utils.formatCurrency(summary.dailyAvgSpend) + '/day' },
          { label: 'Est. Runway', value: utils.round(daysLeft, 1) + ' days' },
          { label: 'Est. Zero Date', value: utils.formatShortDate(utils.formatIsoLocal(nextExhDate)) }
        ],
        suggestion: 'Carry over a stronger buffer into next month by cutting non-essential spending right away.',
        isEstimate: true,
        metricValue: daysLeft
      });
    } else if (daysLeft <= 21 && summary.income > 0 && summary.balance / summary.income < 0.3) {
      alerts.push({
        id: 'exhaustion-watch',
        ruleId: 'balance_exhaustion',
        ruleLabel: RULE_LABELS.balance_exhaustion,
        severity: 'low',
        title: 'Moderate Runway Warning (~' + utils.round(daysLeft, 0) + ' Days)',
        description: 'Your remaining balance is under 30% of monthly income with an estimated ' + utils.round(daysLeft, 1) + ' days of runway at the current rate.',
        reason: 'Estimated balance runway is ' + utils.round(daysLeft, 1) + ' days and remaining balance is ' + utils.round((summary.balance / summary.income) * 100, 0) + '% of income.',
        evidence: [
          { label: 'Remaining Balance', value: utils.formatCurrency(summary.balance) },
          { label: 'Daily Burn Rate', value: utils.formatCurrency(summary.dailyAvgSpend) + '/day' },
          { label: 'Est. Runway', value: utils.round(daysLeft, 1) + ' days' }
        ],
        suggestion: 'Keep spending steady to preserve your emergency cushion for next month.',
        isEstimate: true,
        metricValue: daysLeft
      });
    }

    return alerts;
  }

  function detectImpulsePurchases(monthTxs, summary) {
    var alerts = [];
    var expenses = monthTxs.filter(function (tx) { return tx.type === 'expense'; });
    if (expenses.length === 0) return alerts;

    var avgExpense = summary.expenses / expenses.length;

    for (var i = 0; i < expenses.length; i++) {
      var tx = expenses[i];
      var cat = constants.EXPENSE_CATEGORY_MAP[tx.category];
      if (!cat || cat.isEssential) continue;
      if (tx.amount < 500) continue;

      var shareOfCurrentBal = summary.balance > 0 ? tx.amount / summary.balance : 1;
      var shareOfAvailBefore = (summary.balance + tx.amount) > 0 ? tx.amount / (summary.balance + tx.amount) : 0;
      var multipleOfAvg = avgExpense > 0 ? tx.amount / avgExpense : 0;

      var isBalanceHit = shareOfCurrentBal >= 0.20 || shareOfAvailBefore >= 0.20;
      var isOutlier = expenses.length >= 3 && multipleOfAvg >= 3;

      if (isBalanceHit || isOutlier) {
        var severe = shareOfCurrentBal >= 0.35 || shareOfAvailBefore >= 0.30 || multipleOfAvg >= 4;
        var reasons = [];
        if (shareOfCurrentBal >= 0.20) {
          reasons.push('equals ' + utils.round(shareOfCurrentBal * 100, 0) + '% of your remaining balance');
        } else if (shareOfAvailBefore >= 0.20) {
          reasons.push('consumed ' + utils.round(shareOfAvailBefore * 100, 0) + '% of your pre-purchase balance');
        }
        if (isOutlier) {
          reasons.push('is ' + utils.round(multipleOfAvg, 1) + '× your average expense (' + utils.formatCurrency(avgExpense) + ')');
        }

        alerts.push({
          id: 'impulse-' + tx.id,
          ruleId: 'impulse_purchase',
          ruleLabel: RULE_LABELS.impulse_purchase,
          severity: severe ? 'high' : 'medium',
          title: 'Impulse Purchase Risk: ' + tx.title,
          description: 'A single non-essential ' + cat.label + ' purchase of ' + utils.formatCurrency(tx.amount) + ' on ' + utils.formatShortDate(tx.date) + ' significantly dented your budget.',
          reason: 'Triggered because this non-essential purchase ' + reasons.join(' and ') + '.',
          evidence: [
            { label: 'Amount', value: utils.formatCurrency(tx.amount) },
            { label: 'Category', value: cat.label },
            { label: 'vs Avg Expense', value: utils.round(multipleOfAvg, 1) + '×' },
            { label: 'vs Balance', value: summary.balance > 0 ? utils.round(shareOfCurrentBal * 100, 0) + '%' : 'Over balance' }
          ],
          suggestion: 'Apply a 48-hour cooling-off rule before any non-essential purchase above ' + utils.formatCurrency(Math.max(500, Math.round(avgExpense * 2))) + '.',
          isEstimate: false,
          category: tx.category,
          txIds: [tx.id],
          metricValue: tx.amount
        });
      }
    }

    // Keep alerts sorted largest first
    alerts.sort(function (a, b) {
      return (b.metricValue || 0) - (a.metricValue || 0);
    });

    return alerts;
  }

  function detectSubscriptionLeaks(allTxs, mk, summary) {
    var alerts = [];
    var allRecurring = analytics.getRecurringExpenses(allTxs, mk);
    // Focus subscription leak detection on explicitly flagged recurring charges and
    // auto-detected repeat bills/entertainment charges (exclude everyday food/travel passes).
    var recurring = allRecurring.filter(function (r) {
      return r.flaggedRecurring || r.category === 'bills' || r.category === 'entertainment' || r.category === 'other';
    });
    if (recurring.length === 0) return alerts;

    var monthlyTotal = recurring.reduce(function (acc, r) { return acc + utils.safeNum(r.estimatedMonthly, 0); }, 0);
    var annualTotal = monthlyTotal * 12;
    var pctOfBudget = summary.budgetTotal > 0 ? (monthlyTotal / summary.budgetTotal) * 100 : 0;
    var pctOfIncome = summary.income > 0 ? (monthlyTotal / summary.income) * 100 : 0;

    if (recurring.length >= 3 || pctOfBudget >= 10 || pctOfIncome >= 8) {
      var names = recurring.slice(0, 4).map(function (r) { return r.title; }).join(', ');
      if (recurring.length > 4) names += ' +' + (recurring.length - 4) + ' more';

      var reasons = [];
      if (recurring.length >= 3) reasons.push(recurring.length + ' active recurring payments detected');
      if (pctOfBudget >= 10) reasons.push('consuming ' + utils.round(pctOfBudget, 1) + '% of your monthly budget');
      if (pctOfIncome >= 8) reasons.push('consuming ' + utils.round(pctOfIncome, 1) + '% of your monthly income');

      var severity = pctOfBudget >= 20 || pctOfIncome >= 15 || recurring.length >= 5 ? 'high' : 'medium';

      alerts.push({
        id: 'subscription-leak-summary',
        ruleId: 'subscription_leak',
        ruleLabel: RULE_LABELS.subscription_leak,
        severity: severity,
        title: recurring.length + ' Recurring Payments Costing ' + utils.formatCurrency(monthlyTotal) + '/mo',
        description: 'Detected recurring charges (' + names + ') add up to ' + utils.formatCurrency(annualTotal) + ' per year.',
        reason: 'Triggered because ' + reasons.join(', ') + '.',
        evidence: [
          { label: 'Active Items', value: String(recurring.length) },
          { label: 'Monthly Cost', value: utils.formatCurrency(monthlyTotal) },
          { label: 'Yearly Cost', value: utils.formatCurrency(annualTotal) },
          { label: '% of Budget', value: utils.round(pctOfBudget, 1) + '%' }
        ],
        suggestion: 'Audit unused subscriptions in the What-If Simulator and toggle them off to preview instant monthly savings.',
        isEstimate: false,
        txIds: recurring.reduce(function (acc, r) { return acc.concat(r.currentMonthTxIds || []); }, []),
        metricValue: monthlyTotal
      });
    }

    return alerts;
  }

  function calculateHealthScore(summary, monthTxs, alerts) {
    // 1. Budget Utilisation (25 pts)
    var budgetPct = summary.budgetTotal > 0 ? summary.budgetUsedPct : 0;
    var sBudget;
    if (summary.budgetTotal <= 0) {
      sBudget = 12;
    } else if (budgetPct <= 50) {
      sBudget = 25;
    } else if (budgetPct <= 75) {
      sBudget = linearScale(budgetPct, 50, 25, 75, 20);
    } else if (budgetPct <= 90) {
      sBudget = linearScale(budgetPct, 75, 20, 90, 10);
    } else if (budgetPct <= 100) {
      sBudget = linearScale(budgetPct, 90, 10, 100, 4);
    } else {
      sBudget = linearScale(budgetPct, 100, 4, 125, 0);
    }
    sBudget = utils.round(sBudget, 1);

    // 2. Savings Percentage (25 pts)
    var sSavings;
    if (summary.income <= 0) {
      sSavings = summary.expenses <= 0 ? 10 : 0;
    } else if (summary.savingsRate >= 30) {
      sSavings = 25;
    } else if (summary.savingsRate >= 20) {
      sSavings = linearScale(summary.savingsRate, 20, 20, 30, 25);
    } else if (summary.savingsRate >= 10) {
      sSavings = linearScale(summary.savingsRate, 10, 12, 20, 20);
    } else if (summary.savingsRate >= 0) {
      sSavings = linearScale(summary.savingsRate, 0, 4, 10, 12);
    } else {
      sSavings = linearScale(summary.savingsRate, -25, 0, 0, 4);
    }
    sSavings = utils.round(sSavings, 1);

    // 3. Spending Consistency (15 pts) — coefficient of variation on expense amounts
    var expAmounts = monthTxs
      .filter(function (tx) { return tx.type === 'expense'; })
      .map(function (tx) { return utils.safeNum(tx.amount, 0); });
    var sConsistency = 7.5;
    var consistencyText = 'Insufficient data';
    if (expAmounts.length >= 2) {
      var mean = expAmounts.reduce(function (a, b) { return a + b; }, 0) / expAmounts.length;
      if (mean > 0) {
        var variance = expAmounts.reduce(function (acc, val) {
          var d = val - mean;
          return acc + d * d;
        }, 0) / expAmounts.length;
        var cv = Math.sqrt(variance) / mean;
        if (cv <= 0.5) {
          sConsistency = 15;
          consistencyText = 'Very consistent';
        } else if (cv <= 1.0) {
          sConsistency = linearScale(cv, 0.5, 15, 1.0, 10);
          consistencyText = 'Moderate swings';
        } else if (cv <= 1.8) {
          sConsistency = linearScale(cv, 1.0, 10, 1.8, 4);
          consistencyText = 'Volatile';
        } else {
          sConsistency = linearScale(cv, 1.8, 4, 2.5, 1);
          consistencyText = 'Heavy spikes';
        }
      }
    }
    sConsistency = utils.round(sConsistency, 1);

    // 4. Unusual Expenses (15 pts)
    var anomalyPenalty = 0;
    var anomalyCount = 0;
    for (var i = 0; i < alerts.length; i++) {
      var a = alerts[i];
      if (a.ruleId === 'unusual_expense' || a.ruleId === 'impulse_purchase') {
        anomalyCount += 1;
        anomalyPenalty += a.severity === 'high' || a.severity === 'critical' ? 5 : 3;
      }
    }
    var sUnusual = utils.clamp(15 - anomalyPenalty, 0, 15);
    sUnusual = utils.round(sUnusual, 1);

    // 5. Remaining Balance (20 pts)
    var denom = summary.income > 0 ? summary.income : Math.max(summary.budgetTotal, 1);
    var balRatio = summary.balance / denom;
    var sBalance;
    if (summary.balance <= 0) {
      sBalance = 0;
    } else if (balRatio >= 0.40) {
      sBalance = 20;
    } else if (balRatio >= 0.25) {
      sBalance = linearScale(balRatio, 0.25, 14, 0.40, 20);
    } else if (balRatio >= 0.10) {
      sBalance = linearScale(balRatio, 0.10, 7, 0.25, 14);
    } else {
      sBalance = linearScale(balRatio, 0, 1, 0.10, 7);
    }
    if (summary.isCurrentMonth && summary.daysUntilExhaustion !== null && summary.remainingDays > 0 && summary.daysUntilExhaustion < summary.remainingDays) {
      sBalance = Math.min(sBalance, 6);
    }
    sBalance = utils.round(sBalance, 1);

    var totalScore = Math.round(utils.clamp(sBudget + sSavings + sConsistency + sUnusual + sBalance, 0, 100));
    var gradeInfo = getGradeInfo(totalScore);

    return {
      score: totalScore,
      hasData: true,
      isEmpty: false,
      grade: gradeInfo.grade,
      label: gradeInfo.label,
      color: gradeInfo.color,
      factors: [
        {
          id: 'budget_utilisation',
          label: 'Budget Utilisation',
          weight: 25,
          score: sBudget,
          maxScore: 25,
          valueText: summary.budgetTotal > 0 ? utils.round(budgetPct, 1) + '%' : 'No budget',
          detail: summary.budgetTotal > 0
            ? utils.formatCurrency(summary.expenses) + ' of ' + utils.formatCurrency(summary.budgetTotal) + ' budget used'
            : 'Set a monthly budget for accurate tracking'
        },
        {
          id: 'savings_rate',
          label: 'Savings Percentage',
          weight: 25,
          score: sSavings,
          maxScore: 25,
          valueText: summary.income > 0 ? utils.round(summary.savingsRate, 1) + '%' : 'No income',
          detail: summary.income > 0
            ? utils.formatCurrency(summary.balance) + ' retained from ' + utils.formatCurrency(summary.income)
            : 'Add income records to evaluate savings'
        },
        {
          id: 'spending_consistency',
          label: 'Spending Consistency',
          weight: 15,
          score: sConsistency,
          maxScore: 15,
          valueText: consistencyText,
          detail: expAmounts.length >= 2
            ? 'Measured from variance across ' + expAmounts.length + ' expenses'
            : 'Add more expenses to measure variance'
        },
        {
          id: 'unusual_expenses',
          label: 'Unusual Expenses',
          weight: 15,
          score: sUnusual,
          maxScore: 15,
          valueText: anomalyCount === 0 ? 'None' : anomalyCount + ' flagged',
          detail: anomalyCount === 0
            ? 'No unusual spikes or impulse buys detected'
            : anomalyCount + ' spike/impulse alert(s) reduced this factor'
        },
        {
          id: 'remaining_balance',
          label: 'Remaining Balance',
          weight: 20,
          score: sBalance,
          maxScore: 20,
          valueText: utils.formatCurrency(summary.balance),
          detail: summary.daysUntilExhaustion !== null
            ? 'Est. ~' + utils.round(summary.daysUntilExhaustion, 1) + ' days runway at current burn rate'
            : 'Healthy balance buffer available'
        }
      ]
    };
  }

  function analyze(transactions, budgets, monthKey, options) {
    var mk = utils.monthKey(monthKey);
    var opts = options && typeof options === 'object' ? options : {};
    var dismissedSet = {};
    if (Array.isArray(opts.dismissedAlertIds)) {
      for (var d = 0; d < opts.dismissedAlertIds.length; d++) {
        dismissedSet[opts.dismissedAlertIds[d]] = true;
      }
    }

    var monthTxs = analytics.filterByMonth(transactions, mk);
    if (monthTxs.length === 0) {
      return buildEmptyResult(mk);
    }

    var summary = analytics.getMonthlySummary(transactions, budgets, mk);
    var categories = analytics.getCategoryBreakdown(transactions, mk, budgets);

    var alerts = []
      .concat(detectOverspending(summary, categories))
      .concat(detectUnusualExpenses(transactions, mk, summary, categories))
      .concat(detectSpendingPatterns(monthTxs, summary, categories))
      .concat(detectBalanceExhaustion(summary))
      .concat(detectImpulsePurchases(monthTxs, summary))
      .concat(detectSubscriptionLeaks(transactions, mk, summary));

    // Attach dismissed state & sort by severity rank descending
    var rankMap = constants.RISK_LEVELS;
    alerts = alerts.map(function (alert) {
      return Object.assign({}, alert, {
        dismissed: Boolean(dismissedSet[alert.id])
      });
    });

    alerts.sort(function (a, b) {
      var ra = (rankMap[a.severity] && rankMap[a.severity].rank) || 0;
      var rb = (rankMap[b.severity] && rankMap[b.severity].rank) || 0;
      if (rb !== ra) return rb - ra;
      return (b.metricValue || 0) - (a.metricValue || 0);
    });

    var criticalCount = 0;
    var highCount = 0;
    var mediumCount = 0;
    var lowCount = 0;
    var infoCount = 0;

    for (var i = 0; i < alerts.length; i++) {
      var al = alerts[i];
      if (al.dismissed) continue;
      if (al.severity === 'critical') criticalCount += 1;
      else if (al.severity === 'high') highCount += 1;
      else if (al.severity === 'medium') mediumCount += 1;
      else if (al.severity === 'low') lowCount += 1;
      else infoCount += 1;
    }

    var healthScore = calculateHealthScore(summary, monthTxs, alerts);

    return {
      monthKey: mk,
      alerts: alerts,
      healthScore: healthScore,
      summary: {
        criticalCount: criticalCount,
        highCount: highCount,
        mediumCount: mediumCount,
        lowCount: lowCount,
        infoCount: infoCount,
        totalActive: criticalCount + highCount + mediumCount + lowCount
      }
    };
  }

  SW.risk = {
    RULE_LABELS: RULE_LABELS,
    analyze: analyze
  };
})(typeof window !== 'undefined' ? window : globalThis);
