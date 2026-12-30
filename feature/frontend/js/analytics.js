/**
 * SpendWise — Analytics, Recurring Detection, Heatmap & What-If Simulator
 * Pure calculation engine with zero mutation and zero NaN/Infinity guarantees.
 * Classic IIFE module attached to window.SW.analytics
 */
(function (root) {
  'use strict';

  var SW = (root.SW = root.SW || {});
  var constants = SW.constants;
  var utils = SW.utils;

  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function safeArray(arr) {
    return Array.isArray(arr) ? arr : [];
  }

  function safeBudgets(budgets) {
    var def = constants.DEFAULT_BUDGETS;
    if (!budgets || typeof budgets !== 'object') {
      return { total: def.total, categories: Object.assign({}, def.categories) };
    }
    var cats = Object.assign({}, def.categories);
    if (budgets.categories && typeof budgets.categories === 'object') {
      for (var i = 0; i < constants.EXPENSE_CATEGORIES.length; i++) {
        var id = constants.EXPENSE_CATEGORIES[i].id;
        if (Object.prototype.hasOwnProperty.call(budgets.categories, id)) {
          cats[id] = Math.max(0, utils.safeNum(budgets.categories[id], cats[id]));
        }
      }
    }
    return {
      total: Math.max(0, utils.safeNum(budgets.total, def.total)),
      categories: cats
    };
  }

  function filterByMonth(transactions, monthKey) {
    var mk = utils.monthKey(monthKey);
    return safeArray(transactions)
      .filter(function (tx) {
        return tx && typeof tx.date === 'string' && tx.date.slice(0, 7) === mk;
      })
      .sort(function (a, b) {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return String(a.id || '') < String(b.id || '') ? 1 : -1;
      });
  }

  function getMonthlySummary(transactions, budgets, monthKey) {
    var mk = utils.monthKey(monthKey);
    var b = safeBudgets(budgets);
    var txs = filterByMonth(transactions, mk);

    var income = 0;
    var expenses = 0;
    var incomeCount = 0;
    var expenseCount = 0;

    for (var i = 0; i < txs.length; i++) {
      var tx = txs[i];
      var amt = Math.max(0, utils.safeNum(tx.amount, 0));
      if (tx.type === 'income') {
        income += amt;
        incomeCount += 1;
      } else if (tx.type === 'expense') {
        expenses += amt;
        expenseCount += 1;
      }
    }

    income = utils.round(income, 2);
    expenses = utils.round(expenses, 2);
    var balance = utils.round(income - expenses, 2);
    var savings = utils.round(Math.max(0, balance), 2);
    var savingsRate = income > 0 ? utils.round(((income - expenses) / income) * 100, 1) : 0;

    var budgetTotal = utils.round(b.total, 2);
    var budgetUsedPct = budgetTotal > 0 ? utils.round((expenses / budgetTotal) * 100, 1) : 0;
    var budgetRemaining = utils.round(budgetTotal - expenses, 2);

    var dim = utils.daysInMonth(mk);
    var elapsedDays = utils.getElapsedDays(mk);
    var remainingDays = utils.getRemainingDays(mk);
    var currentMonthFlag = utils.isCurrentMonth(mk);

    var effectiveElapsed = elapsedDays > 0 ? elapsedDays : dim;
    var dailyAvgSpend = expenses > 0 && effectiveElapsed > 0 ? utils.round(expenses / effectiveElapsed, 2) : 0;

    var projectedMonthEndSpend;
    if (elapsedDays === 0) {
      // Future month
      projectedMonthEndSpend = 0;
    } else if (currentMonthFlag) {
      projectedMonthEndSpend = utils.round(dailyAvgSpend * dim, 2);
    } else {
      // Past month completed
      projectedMonthEndSpend = expenses;
    }

    var projectedBalance = utils.round(income - projectedMonthEndSpend, 2);

    var daysUntilExhaustion = null;
    if (expenses > 0 || income > 0) {
      if (balance <= 0 && expenses > 0) {
        daysUntilExhaustion = 0;
      } else if (balance > 0 && dailyAvgSpend > 0) {
        daysUntilExhaustion = utils.round(balance / dailyAvgSpend, 1);
      }
    }

    return {
      monthKey: mk,
      income: income,
      expenses: expenses,
      balance: balance,
      savings: savings,
      savingsRate: isFinite(savingsRate) ? savingsRate : 0,
      budgetTotal: budgetTotal,
      budgetUsedPct: isFinite(budgetUsedPct) ? budgetUsedPct : 0,
      budgetRemaining: budgetRemaining,
      txCount: txs.length,
      incomeCount: incomeCount,
      expenseCount: expenseCount,
      elapsedDays: elapsedDays,
      remainingDays: remainingDays,
      daysInMonth: dim,
      dailyAvgSpend: isFinite(dailyAvgSpend) ? dailyAvgSpend : 0,
      projectedMonthEndSpend: isFinite(projectedMonthEndSpend) ? projectedMonthEndSpend : 0,
      projectedBalance: isFinite(projectedBalance) ? projectedBalance : 0,
      daysUntilExhaustion: daysUntilExhaustion !== null && isFinite(daysUntilExhaustion) ? daysUntilExhaustion : null,
      isCurrentMonth: currentMonthFlag
    };
  }

  function getCategoryBreakdown(transactions, monthKey, budgets) {
    var mk = utils.monthKey(monthKey);
    var b = safeBudgets(budgets);
    var txs = filterByMonth(transactions, mk);

    var totals = {};
    var counts = {};
    var totalExpense = 0;
    var i;

    for (i = 0; i < constants.EXPENSE_CATEGORIES.length; i++) {
      var cid = constants.EXPENSE_CATEGORIES[i].id;
      totals[cid] = 0;
      counts[cid] = 0;
    }

    for (i = 0; i < txs.length; i++) {
      var tx = txs[i];
      if (tx.type !== 'expense') continue;
      var amt = Math.max(0, utils.safeNum(tx.amount, 0));
      var catId = Object.prototype.hasOwnProperty.call(totals, tx.category) ? tx.category : 'other';
      totals[catId] += amt;
      counts[catId] += 1;
      totalExpense += amt;
    }

    var result = constants.EXPENSE_CATEGORIES.map(function (cat) {
      var spent = utils.round(totals[cat.id] || 0, 2);
      var count = counts[cat.id] || 0;
      var budget = utils.round(utils.safeNum(b.categories[cat.id], 0), 2);
      var pctOfTotal = totalExpense > 0 ? utils.round((spent / totalExpense) * 100, 1) : 0;
      var budgetUsedPct = budget > 0 ? utils.round((spent / budget) * 100, 1) : 0;
      var avgTx = count > 0 ? utils.round(spent / count, 2) : 0;

      return {
        id: cat.id,
        label: cat.label,
        color: cat.color,
        icon: cat.icon,
        spent: spent,
        count: count,
        pctOfTotal: isFinite(pctOfTotal) ? pctOfTotal : 0,
        budget: budget,
        budgetUsedPct: isFinite(budgetUsedPct) ? budgetUsedPct : 0,
        avgTx: isFinite(avgTx) ? avgTx : 0,
        isEssential: Boolean(cat.isEssential)
      };
    });

    result.sort(function (a, bItem) {
      if (bItem.spent !== a.spent) return bItem.spent - a.spent;
      if (bItem.budget !== a.budget) return bItem.budget - a.budget;
      return a.label.localeCompare(bItem.label);
    });

    return result;
  }

  function getDailySeries(transactions, monthKey, budgetTotal) {
    var mk = utils.monthKey(monthKey);
    var dim = utils.daysInMonth(mk);
    var elapsed = utils.getElapsedDays(mk);
    var isCurr = utils.isCurrentMonth(mk);
    var target = Math.max(0, utils.safeNum(budgetTotal, constants.DEFAULT_BUDGETS.total));

    var txs = filterByMonth(transactions, mk);
    var expByDay = new Array(dim);
    var incByDay = new Array(dim);
    var d;
    for (d = 0; d < dim; d++) {
      expByDay[d] = 0;
      incByDay[d] = 0;
    }

    for (var i = 0; i < txs.length; i++) {
      var tx = txs[i];
      var dayNum = parseInt(String(tx.date || '').slice(8, 10), 10);
      if (!isFinite(dayNum) || dayNum < 1 || dayNum > dim) continue;
      var amt = Math.max(0, utils.safeNum(tx.amount, 0));
      if (tx.type === 'expense') {
        expByDay[dayNum - 1] += amt;
      } else if (tx.type === 'income') {
        incByDay[dayNum - 1] += amt;
      }
    }

    var labels = [];
    var dates = [];
    var dailyExpense = [];
    var dailyIncome = [];
    var cumulativeExpense = [];
    var idealPace = [];
    var projectedExpense = [];

    var runningExp = 0;
    var lastActualCum = 0;
    var elapsedTotalExp = 0;

    for (d = 1; d <= dim; d++) {
      if (elapsed > 0 && d <= elapsed) {
        elapsedTotalExp += expByDay[d - 1];
      }
    }
    var dailyAvg = elapsed > 0 ? elapsedTotalExp / elapsed : 0;

    for (d = 1; d <= dim; d++) {
      var pad = d < 10 ? '0' + d : String(d);
      labels.push(String(d));
      dates.push(mk + '-' + pad);
      var dayExp = utils.round(expByDay[d - 1], 2);
      var dayInc = utils.round(incByDay[d - 1], 2);
      dailyExpense.push(dayExp);
      dailyIncome.push(dayInc);
      idealPace.push(utils.round((target / dim) * d, 2));

      runningExp += expByDay[d - 1];

      if (elapsed === 0) {
        // Future month
        cumulativeExpense.push(null);
        projectedExpense.push(null);
      } else if (isCurr) {
        if (d <= elapsed) {
          var cumVal = utils.round(runningExp, 2);
          cumulativeExpense.push(cumVal);
          lastActualCum = cumVal;
          // Anchor projection line at today's actual point so Chart.js connects cleanly
          projectedExpense.push(d === elapsed ? cumVal : null);
        } else {
          cumulativeExpense.push(null);
          projectedExpense.push(utils.round(lastActualCum + dailyAvg * (d - elapsed), 2));
        }
      } else {
        // Past month
        cumulativeExpense.push(utils.round(runningExp, 2));
        projectedExpense.push(null);
      }
    }

    return {
      labels: labels,
      dates: dates,
      dailyExpense: dailyExpense,
      dailyIncome: dailyIncome,
      cumulativeExpense: cumulativeExpense,
      idealPace: idealPace,
      projectedExpense: projectedExpense
    };
  }

  function getMonthlyComparison(transactions, endMonthKey, count) {
    var totalMonths = typeof count === 'number' && count > 0 ? Math.min(24, Math.floor(count)) : 6;
    var endMk = utils.monthKey(endMonthKey);
    var out = [];

    for (var offset = totalMonths - 1; offset >= 0; offset--) {
      var mk = utils.prevMonthKey(endMk, offset);
      var summary = getMonthlySummary(transactions, constants.DEFAULT_BUDGETS, mk);
      out.push({
        monthKey: mk,
        label: utils.formatShortMonthLabel(mk),
        fullLabel: utils.formatMonthLabel(mk),
        income: summary.income,
        expenses: summary.expenses,
        savings: summary.savings,
        balance: summary.balance
      });
    }

    return out;
  }

  function getHeatmapData(transactions, modeOrMonth, days) {
    var txs = safeArray(transactions);
    var mode = String(modeOrMonth || utils.monthKey(new Date()));
    var datesList = [];
    var rollingMatch = mode.match(/^rolling(?:-(\d+))?$/);

    if (rollingMatch) {
      var span = rollingMatch[1] ? parseInt(rollingMatch[1], 10) : (typeof days === 'number' && days > 0 ? Math.floor(days) : 90);
      span = utils.clamp(span, 7, 366);
      var endDate = utils.parseIsoDateLocal(utils.todayIso());
      for (var k = span - 1; k >= 0; k--) {
        var cur = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - k);
        datesList.push(utils.formatIsoLocal(cur));
      }
    } else {
      var mk = utils.monthKey(mode);
      var dim = utils.daysInMonth(mk);
      for (var d = 1; d <= dim; d++) {
        datesList.push(mk + '-' + (d < 10 ? '0' + d : String(d)));
      }
    }

    var dateSet = {};
    var i;
    for (i = 0; i < datesList.length; i++) {
      dateSet[datesList[i]] = { total: 0, income: 0, count: 0, transactions: [] };
    }

    var expCats = constants.EXPENSE_CATEGORIES;
    var catIndex = {};
    var grid = [];
    var r;
    for (i = 0; i < expCats.length; i++) {
      catIndex[expCats[i].id] = i;
    }
    for (r = 0; r < 7; r++) {
      grid.push(new Array(expCats.length).fill(0));
    }

    for (i = 0; i < txs.length; i++) {
      var tx = txs[i];
      if (!tx || typeof tx.date !== 'string') continue;
      var bucket = dateSet[tx.date];
      if (!bucket) continue;
      var amt = Math.max(0, utils.safeNum(tx.amount, 0));
      bucket.count += 1;
      bucket.transactions.push(tx);
      if (tx.type === 'expense') {
        bucket.total += amt;
        var dt = utils.parseIsoDateLocal(tx.date);
        var wd = dt.getDay();
        var ci = Object.prototype.hasOwnProperty.call(catIndex, tx.category) ? catIndex[tx.category] : catIndex.other;
        if (ci !== undefined) {
          grid[wd][ci] = utils.round(grid[wd][ci] + amt, 2);
        }
      } else if (tx.type === 'income') {
        bucket.income += amt;
      }
    }

    var maxSpend = 0;
    var totalSpend = 0;
    var activeDays = 0;

    for (i = 0; i < datesList.length; i++) {
      var entry = dateSet[datesList[i]];
      if (entry.total > 0) {
        activeDays += 1;
        totalSpend += entry.total;
        if (entry.total > maxSpend) maxSpend = entry.total;
      }
    }

    var cells = datesList.map(function (iso) {
      var entry = dateSet[iso];
      var dt = utils.parseIsoDateLocal(iso);
      var total = utils.round(entry.total, 2);
      var level = 0;
      if (total > 0 && maxSpend > 0) {
        var ratio = total / maxSpend;
        if (ratio <= 0.25) level = 1;
        else if (ratio <= 0.5) level = 2;
        else if (ratio <= 0.75) level = 3;
        else level = 4;
      }
      return {
        date: iso,
        day: dt.getDate(),
        weekday: dt.getDay(),
        weekdayLabel: WEEKDAYS[dt.getDay()],
        total: total,
        income: utils.round(entry.income, 2),
        count: entry.count,
        level: level,
        transactions: entry.transactions
      };
    });

    var maxCell = 0;
    for (r = 0; r < 7; r++) {
      for (var c = 0; c < expCats.length; c++) {
        if (grid[r][c] > maxCell) maxCell = grid[r][c];
      }
    }

    return {
      mode: mode,
      startDate: datesList[0] || '',
      endDate: datesList[datesList.length - 1] || '',
      cells: cells,
      maxSpend: utils.round(maxSpend, 2),
      totalSpend: utils.round(totalSpend, 2),
      activeDays: activeDays,
      avgActiveDay: activeDays > 0 ? utils.round(totalSpend / activeDays, 2) : 0,
      matrix: {
        days: WEEKDAYS.slice(),
        categories: expCats.map(function (cat) {
          return { id: cat.id, label: cat.label, color: cat.color };
        }),
        grid: grid,
        maxCell: utils.round(maxCell, 2)
      }
    };
  }

  function normalizeTitleKey(title) {
    return String(title || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getRecurringExpenses(transactions, monthKey) {
    var txs = safeArray(transactions).filter(function (tx) {
      if (!tx || tx.type !== 'expense') return false;
      if (monthKey && typeof tx.date === 'string') {
        return tx.date.slice(0, 7) <= utils.monthKey(monthKey);
      }
      return true;
    });

    // Group by category + normalized title
    var groups = {};
    for (var i = 0; i < txs.length; i++) {
      var tx = txs[i];
      var normTitle = normalizeTitleKey(tx.title) || tx.category;
      var groupKey = tx.category + '::' + normTitle;
      if (!groups[groupKey]) {
        groups[groupKey] = {
          key: groupKey,
          title: tx.title,
          category: tx.category,
          items: []
        };
      }
      groups[groupKey].items.push(tx);
    }

    var results = [];
    var targetMk = monthKey ? utils.monthKey(monthKey) : null;

    Object.keys(groups).forEach(function (gKey) {
      var group = groups[gKey];
      var items = group.items.slice().sort(function (a, b) {
        return a.date < b.date ? 1 : -1;
      });

      var monthsMap = {};
      var flaggedRecurring = false;
      var sum = 0;
      var txIds = [];
      var targetMonthAmount = null;
      var targetMonthTxIds = [];

      for (var j = 0; j < items.length; j++) {
        var it = items[j];
        var amt = Math.max(0, utils.safeNum(it.amount, 0));
        sum += amt;
        txIds.push(it.id);
        if (it.recurring) flaggedRecurring = true;
        var mk = String(it.date || '').slice(0, 7);
        if (mk) monthsMap[mk] = true;
        if (targetMk && mk === targetMk) {
          targetMonthAmount = (targetMonthAmount || 0) + amt;
          targetMonthTxIds.push(it.id);
        }
      }

      var months = Object.keys(monthsMap).sort();
      var avgAmount = items.length > 0 ? sum / items.length : 0;

      // Verify amounts are close (within 30% of average) for auto-detection
      var amountsClose = true;
      if (!flaggedRecurring && avgAmount > 0) {
        for (var k = 0; k < items.length; k++) {
          var diffRatio = Math.abs(utils.safeNum(items[k].amount, 0) - avgAmount) / avgAmount;
          if (diffRatio > 0.30) {
            amountsClose = false;
            break;
          }
        }
      }

      var isRecurringMatch = flaggedRecurring || (months.length >= 2 && amountsClose);
      if (!isRecurringMatch) return;

      // If scoped to a specific month, include if present in that month OR seen across >= 2 months historically
      var estimatedMonthly = targetMonthAmount !== null ? targetMonthAmount : avgAmount;

      results.push({
        key: gKey,
        title: items[0].title,
        category: group.category,
        avgAmount: utils.round(avgAmount, 2),
        count: items.length,
        months: months,
        lastDate: items[0].date || '',
        flaggedRecurring: flaggedRecurring,
        estimatedMonthly: utils.round(estimatedMonthly, 2),
        txIds: txIds,
        currentMonthTxIds: targetMonthTxIds
      });
    });

    results.sort(function (a, b) {
      if (b.estimatedMonthly !== a.estimatedMonthly) return b.estimatedMonthly - a.estimatedMonthly;
      return a.title.localeCompare(b.title);
    });

    return results;
  }

  function cloneTx(tx) {
    return {
      id: tx.id,
      type: tx.type,
      amount: tx.amount,
      category: tx.category,
      title: tx.title,
      date: tx.date,
      note: tx.note,
      recurring: Boolean(tx.recurring),
      simulated: Boolean(tx.simulated)
    };
  }

  function scaleCategoryExpensesInPlace(txs, mk, categoryId, targetRatio) {
    var r = utils.clamp(targetRatio, 0, 10);
    for (var i = 0; i < txs.length; i++) {
      var tx = txs[i];
      if (tx.type === 'expense' && tx.date.slice(0, 7) === mk && tx.category === categoryId) {
        tx.amount = utils.round(Math.max(0, tx.amount * r), 2);
      }
    }
  }

  function runWhatIfSimulation(transactions, budgets, monthKey, scenario) {
    var mk = utils.monthKey(monthKey);
    var sc = scenario && typeof scenario === 'object' ? scenario : {};
    var baseBudgets = safeBudgets(budgets);
    var simBudgets = {
      total: baseBudgets.total,
      categories: Object.assign({}, baseBudgets.categories)
    };

    var baseTxs = safeArray(transactions).map(cloneTx);
    var simTxs = baseTxs.map(cloneTx);

    var elapsed = utils.getElapsedDays(mk);
    var simDay = elapsed > 0 ? elapsed : 1;
    var simDate = mk + '-' + (simDay < 10 ? '0' + simDay : String(simDay));

    // 1. Cancel selected recurring subscriptions in the target month
    var cancelKeys = Array.isArray(sc.cancelSubscriptionKeys) ? sc.cancelSubscriptionKeys : [];
    if (cancelKeys.length > 0) {
      var recurring = getRecurringExpenses(baseTxs, mk);
      var cancelTxIds = {};
      for (var ri = 0; ri < recurring.length; ri++) {
        var grp = recurring[ri];
        if (cancelKeys.indexOf(grp.key) !== -1) {
          var ids = grp.currentMonthTxIds || [];
          for (var ii = 0; ii < ids.length; ii++) {
            cancelTxIds[ids[ii]] = true;
          }
        }
      }
      simTxs = simTxs.filter(function (tx) {
        return !cancelTxIds[tx.id];
      });
    }

    // 2. Reduce top spending category by percentage if requested
    var reducePct = utils.clamp(utils.safeNum(sc.reduceTopCategoryPct, 0), 0, 100);
    if (reducePct > 0) {
      var baseCats = getCategoryBreakdown(simTxs, mk, simBudgets);
      if (baseCats.length > 0 && baseCats[0].spent > 0) {
        scaleCategoryExpensesInPlace(simTxs, mk, baseCats[0].id, 1 - reducePct / 100);
      }
    }

    // 3. Apply per-category rupee deltas (extraByCategory: { food: -500, shopping: 1000 })
    var extraMap = sc.extraByCategory && typeof sc.extraByCategory === 'object' ? sc.extraByCategory : {};
    Object.keys(extraMap).forEach(function (catId) {
      var delta = utils.safeNum(extraMap[catId], 0);
      if (delta === 0) return;
      if (delta > 0) {
        simTxs.push({
          id: 'sim-extra-' + catId,
          type: 'expense',
          amount: utils.round(delta, 2),
          category: catId,
          title: 'Simulated ' + ((constants.EXPENSE_CATEGORY_MAP[catId] && constants.EXPENSE_CATEGORY_MAP[catId].label) || catId) + ' Change',
          date: simDate,
          note: 'What-If scenario adjustment',
          recurring: false,
          simulated: true
        });
      } else {
        // Negative delta reduces existing category spending proportionally, floored at 0
        var catTotal = 0;
        for (var ci = 0; ci < simTxs.length; ci++) {
          var t = simTxs[ci];
          if (t.type === 'expense' && t.date.slice(0, 7) === mk && t.category === catId) {
            catTotal += t.amount;
          }
        }
        if (catTotal > 0) {
          var targetTotal = Math.max(0, catTotal + delta);
          scaleCategoryExpensesInPlace(simTxs, mk, catId, targetTotal / catTotal);
        }
      }
    });

    // 4. Optional one-time impulse purchase
    var oneTime = Math.max(0, utils.safeNum(sc.oneTimePurchase, 0));
    if (oneTime > 0) {
      simTxs.push({
        id: 'sim-one-time-purchase',
        type: 'expense',
        amount: utils.round(oneTime, 2),
        category: 'shopping',
        title: 'Simulated One-Time Purchase',
        date: simDate,
        note: 'What-If impulse purchase test',
        recurring: false,
        simulated: true
      });
    }

    // 5. Income delta
    var incDelta = utils.safeNum(sc.incomeDelta, 0);
    if (incDelta > 0) {
      simTxs.push({
        id: 'sim-income-delta',
        type: 'income',
        amount: utils.round(incDelta, 2),
        category: 'other',
        title: 'Simulated Extra Income',
        date: simDate,
        note: 'What-If income adjustment',
        recurring: false,
        simulated: true
      });
    } else if (incDelta < 0) {
      var totalInc = 0;
      for (var xi = 0; xi < simTxs.length; xi++) {
        var txInc = simTxs[xi];
        if (txInc.type === 'income' && txInc.date.slice(0, 7) === mk) {
          totalInc += txInc.amount;
        }
      }
      if (totalInc > 0) {
        var incRatio = Math.max(0, totalInc + incDelta) / totalInc;
        for (var yi = 0; yi < simTxs.length; yi++) {
          var tx2 = simTxs[yi];
          if (tx2.type === 'income' && tx2.date.slice(0, 7) === mk) {
            tx2.amount = utils.round(Math.max(0, tx2.amount * incRatio), 2);
          }
        }
      }
    }

    // 6. Custom monthly budget override
    if (sc.customMonthlyBudget !== null && sc.customMonthlyBudget !== undefined && sc.customMonthlyBudget !== '') {
      var customBudget = utils.safeNum(sc.customMonthlyBudget, NaN);
      if (isFinite(customBudget) && customBudget > 0) {
        simBudgets.total = utils.round(customBudget, 0);
      }
    }

    // Drop zeroed-out simulated items so average expense & counts remain accurate
    simTxs = simTxs.filter(function (tx) {
      return tx.amount > 0;
    });

    var baselineSummary = getMonthlySummary(baseTxs, baseBudgets, mk);
    var simulatedSummary = getMonthlySummary(simTxs, simBudgets, mk);

    var baselineRisk = SW.risk ? SW.risk.analyze(baseTxs, baseBudgets, mk) : { alerts: [], healthScore: { score: 0 } };
    var simulatedRisk = SW.risk ? SW.risk.analyze(simTxs, simBudgets, mk) : { alerts: [], healthScore: { score: 0 } };

    // Diff alerts (ignore info alerts)
    var baseAlertMap = {};
    var simAlertMap = {};
    var a;
    for (a = 0; a < baselineRisk.alerts.length; a++) {
      if (baselineRisk.alerts[a].severity !== 'info') {
        baseAlertMap[baselineRisk.alerts[a].id] = baselineRisk.alerts[a];
      }
    }
    for (a = 0; a < simulatedRisk.alerts.length; a++) {
      if (simulatedRisk.alerts[a].severity !== 'info') {
        simAlertMap[simulatedRisk.alerts[a].id] = simulatedRisk.alerts[a];
      }
    }

    var newlyTriggeredAlerts = [];
    var resolvedAlerts = [];
    Object.keys(simAlertMap).forEach(function (id) {
      if (!baseAlertMap[id]) newlyTriggeredAlerts.push(simAlertMap[id]);
    });
    Object.keys(baseAlertMap).forEach(function (id) {
      if (!simAlertMap[id]) resolvedAlerts.push(baseAlertMap[id]);
    });

    var baseBreakdown = getCategoryBreakdown(baseTxs, mk, baseBudgets);
    var simBreakdown = getCategoryBreakdown(simTxs, mk, simBudgets);
    var simCatMap = {};
    for (var bi = 0; bi < simBreakdown.length; bi++) {
      simCatMap[simBreakdown[bi].id] = simBreakdown[bi];
    }

    var categoryComparison = baseBreakdown.map(function (bCat) {
      var sCat = simCatMap[bCat.id] || { spent: 0, budget: bCat.budget };
      return {
        id: bCat.id,
        label: bCat.label,
        color: bCat.color,
        baseline: bCat.spent,
        simulated: sCat.spent,
        delta: utils.round(sCat.spent - bCat.spent, 2),
        budget: sCat.budget
      };
    });

    var exhDelta = null;
    if (baselineSummary.daysUntilExhaustion !== null && simulatedSummary.daysUntilExhaustion !== null) {
      exhDelta = utils.round(simulatedSummary.daysUntilExhaustion - baselineSummary.daysUntilExhaustion, 1);
    }

    return {
      baselineSummary: baselineSummary,
      simulatedSummary: simulatedSummary,
      baselineRisk: baselineRisk,
      simulatedRisk: simulatedRisk,
      delta: {
        balance: utils.round(simulatedSummary.balance - baselineSummary.balance, 2),
        expenses: utils.round(simulatedSummary.expenses - baselineSummary.expenses, 2),
        income: utils.round(simulatedSummary.income - baselineSummary.income, 2),
        budgetUsedPct: utils.round(simulatedSummary.budgetUsedPct - baselineSummary.budgetUsedPct, 1),
        healthScore: utils.round((simulatedRisk.healthScore.score || 0) - (baselineRisk.healthScore.score || 0), 0),
        daysUntilExhaustion: exhDelta
      },
      newlyTriggeredAlerts: newlyTriggeredAlerts,
      resolvedAlerts: resolvedAlerts,
      categoryComparison: categoryComparison
    };
  }

  SW.analytics = {
    filterByMonth: filterByMonth,
    getMonthlySummary: getMonthlySummary,
    getCategoryBreakdown: getCategoryBreakdown,
    getDailySeries: getDailySeries,
    getMonthlyComparison: getMonthlyComparison,
    getHeatmapData: getHeatmapData,
    getRecurringExpenses: getRecurringExpenses,
    runWhatIfSimulation: runWhatIfSimulation
  };
})(typeof window !== 'undefined' ? window : globalThis);
