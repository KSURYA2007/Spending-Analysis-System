/* SpendWise – Liquid Finance Chart.js Wrapper (Light Pearl / Emerald / Lavender Theme) */
(function (global) {
  'use strict';

  var SW = (global.SW = global.SW || {});
  var registry = {};

  var FONT_SANS = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  var FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

  var PALETTE = {
    ink: '#0f172a',
    inkSoft: '#334155',
    muted: '#64748b',
    grid: 'rgba(15, 23, 42, 0.055)',
    emerald: '#10b981',
    emeraldDeep: '#059669',
    teal: '#14b8a6',
    lavender: '#8b5cf6',
    lavenderDeep: '#7c3aed',
    amber: '#f59e0b',
    rose: '#f43f5e',
    slate: '#94a3b8',
    slateSoft: 'rgba(148, 163, 184, 0.35)',
  };

  function fmtInr(val) {
    if (SW.utils && typeof SW.utils.formatCurrency === 'function') {
      return SW.utils.formatCurrency(val, 'INR', false);
    }
    var n = Number(val) || 0;
    return (n < 0 ? '-' : '') + '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
  }

  function fmtCompact(val) {
    if (SW.utils && typeof SW.utils.formatCompact === 'function') {
      return SW.utils.formatCompact(val);
    }
    var n = Number(val) || 0;
    var abs = Math.abs(n);
    var sign = n < 0 ? '-' : '';
    if (abs >= 100000) return sign + '₹' + (abs / 100000).toFixed(1) + 'L';
    if (abs >= 1000) return sign + '₹' + (abs / 1000).toFixed(1) + 'k';
    return sign + '₹' + Math.round(abs);
  }

  function applyThemeDefaults() {
    if (!global.Chart || !global.Chart.defaults) return;
    var d = global.Chart.defaults;
    d.color = PALETTE.muted;
    d.font.family = FONT_SANS;
    d.font.size = 11.5;
    if (d.plugins && d.plugins.tooltip) {
      d.plugins.tooltip.backgroundColor = 'rgba(255, 255, 255, 0.94)';
      d.plugins.tooltip.titleColor = PALETTE.ink;
      d.plugins.tooltip.bodyColor = PALETTE.inkSoft;
      d.plugins.tooltip.borderColor = 'rgba(15, 23, 42, 0.08)';
      d.plugins.tooltip.borderWidth = 1;
      d.plugins.tooltip.padding = 12;
      d.plugins.tooltip.cornerRadius = 14;
      d.plugins.tooltip.displayColors = true;
      d.plugins.tooltip.boxPadding = 5;
      d.plugins.tooltip.usePointStyle = true;
      d.plugins.tooltip.titleFont = { family: FONT_SANS, weight: '700', size: 12 };
      d.plugins.tooltip.bodyFont = { family: FONT_SANS, weight: '500', size: 11.5 };
    }
    if (d.plugins && d.plugins.legend && d.plugins.legend.labels) {
      d.plugins.legend.labels.color = PALETTE.inkSoft;
      d.plugins.legend.labels.usePointStyle = true;
      d.plugins.legend.labels.pointStyleWidth = 8;
      d.plugins.legend.labels.boxHeight = 8;
      d.plugins.legend.labels.padding = 14;
      d.plugins.legend.labels.font = { family: FONT_SANS, weight: '500', size: 11.5 };
    }
  }

  function destroy(canvasId) {
    if (registry[canvasId]) {
      try {
        registry[canvasId].destroy();
      } catch (_) {
        /* ignore */
      }
      delete registry[canvasId];
    }
  }

  function destroyAll() {
    Object.keys(registry).forEach(destroy);
  }

  function clearFallback(parent) {
    if (!parent) return;
    var existing = parent.querySelector('.sw-chart-fallback');
    if (existing) existing.parentNode.removeChild(existing);
  }

  function showFallback(canvasId, message, iconName) {
    destroy(canvasId);
    var canvas = document.getElementById(canvasId);
    if (!canvas) return;
    var parent = canvas.parentNode;
    if (!parent) return;
    canvas.style.display = 'none';
    clearFallback(parent);
    var div = document.createElement('div');
    div.className = 'sw-chart-fallback';
    div.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px;color:#64748b;font-size:13px;gap:8px;';
    var ic = SW.ui && SW.ui.icon ? SW.ui.icon(iconName || 'barChart', 22) : '';
    var safeMsg = SW.ui && SW.ui.escapeHtml ? SW.ui.escapeHtml(message) : String(message);
    div.innerHTML =
      '<div style="width:42px;height:42px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,0.04);color:#94a3b8;">' +
      ic +
      '</div><div style="max-width:260px;line-height:1.45;">' +
      safeMsg +
      '</div>';
    if (getComputedStyle(parent).position === 'static') {
      parent.style.position = 'relative';
    }
    parent.appendChild(div);
  }

  function prepareCanvas(canvasId) {
    destroy(canvasId);
    var canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    if (typeof global.Chart !== 'function') {
      showFallback(
        canvasId,
        'Charts are unavailable right now (Chart.js could not be loaded).',
        'alertTriangle'
      );
      return null;
    }
    applyThemeDefaults();
    canvas.style.display = 'block';
    clearFallback(canvas.parentNode);
    return canvas.getContext('2d');
  }

  function baseGrid() {
    return {
      color: PALETTE.grid,
      drawBorder: false,
      borderDash: [3, 4],
    };
  }

  function makeVerticalGrad(ctx, topColor, midColor, bottomColor, height) {
    var grad = ctx.createLinearGradient(0, 0, 0, height || 260);
    grad.addColorStop(0, topColor);
    if (midColor) grad.addColorStop(0.55, midColor);
    grad.addColorStop(1, bottomColor);
    return grad;
  }

  /* 1. Monthly Income vs Expenses (grouped pill bars) */
  function renderIncomeExpenseChart(canvasId, monthlySeries) {
    var ctx = prepareCanvas(canvasId);
    if (!ctx) return null;
    var rows = Array.isArray(monthlySeries) ? monthlySeries : [];
    var hasAny = rows.some(function (r) {
      return (Number(r.income) || 0) > 0 || (Number(r.expenses) || 0) > 0;
    });
    if (!hasAny) {
      showFallback(canvasId, 'Add income or expenses to compare monthly cash flow.', 'barChart');
      return null;
    }

    var incGrad = makeVerticalGrad(ctx, 'rgba(16, 185, 129, 0.92)', 'rgba(20, 184, 166, 0.72)', 'rgba(16, 185, 129, 0.50)', 260);
    var expGrad = makeVerticalGrad(ctx, 'rgba(244, 63, 94, 0.78)', 'rgba(244, 63, 94, 0.58)', 'rgba(251, 113, 133, 0.42)', 260);

    var chart = new global.Chart(ctx, {
      type: 'bar',
      data: {
        labels: rows.map(function (r) {
          return r.label || r.monthKey || '';
        }),
        datasets: [
          {
            label: 'Income',
            data: rows.map(function (r) {
              return Number(r.income) || 0;
            }),
            backgroundColor: incGrad,
            hoverBackgroundColor: PALETTE.emeraldDeep,
            borderRadius: 10,
            borderSkipped: false,
            maxBarThickness: 28,
          },
          {
            label: 'Expenses',
            data: rows.map(function (r) {
              return Number(r.expenses) || 0;
            }),
            backgroundColor: expGrad,
            hoverBackgroundColor: '#e11d48',
            borderRadius: 10,
            borderSkipped: false,
            maxBarThickness: 28,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end' },
          tooltip: {
            callbacks: {
              label: function (c) {
                return ' ' + c.dataset.label + ': ' + fmtInr(c.parsed.y);
              },
              afterBody: function (items) {
                if (items.length < 2) return '';
                var net = (items[0].parsed.y || 0) - (items[1].parsed.y || 0);
                return '\nNet Flow: ' + (net >= 0 ? '+' : '-') + fmtInr(Math.abs(net));
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: PALETTE.muted, font: { family: FONT_SANS, size: 11.5 } },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: baseGrid(),
            ticks: {
              color: PALETTE.muted,
              font: { family: FONT_MONO, size: 10.5 },
              callback: function (v) {
                return fmtCompact(v);
              },
            },
          },
        },
      },
    });
    registry[canvasId] = chart;
    return chart;
  }

  /* 2. Category Expense Doughnut with airy pearl center total callout */
  function renderCategoryDoughnut(canvasId, categoryBreakdown) {
    var ctx = prepareCanvas(canvasId);
    if (!ctx) return null;
    var rows = (Array.isArray(categoryBreakdown) ? categoryBreakdown : []).filter(function (c) {
      return (Number(c.spent) || 0) > 0;
    });
    if (rows.length === 0) {
      showFallback(canvasId, 'No expenses recorded for this month yet.', 'activity');
      return null;
    }

    var total = rows.reduce(function (sum, c) {
      return sum + (Number(c.spent) || 0);
    }, 0);

    var fallbackColors = [
      PALETTE.emerald,
      PALETTE.lavender,
      PALETTE.teal,
      PALETTE.amber,
      PALETTE.rose,
      '#6366f1',
      '#0ea5e9',
      '#94a3b8',
    ];

    var centerTextPlugin = {
      id: 'swDoughnutCenter',
      afterDraw: function (chart) {
        var area = chart.chartArea;
        if (!area) return;
        var c = chart.ctx;
        var cx = (area.left + area.right) / 2;
        var cy = (area.top + area.bottom) / 2;
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PALETTE.muted;
        c.font = '600 10px ' + FONT_MONO;
        c.fillText('TOTAL SPENT', cx, cy - 12);
        c.fillStyle = PALETTE.ink;
        c.font = '700 19px ' + FONT_SANS;
        c.fillText(fmtCompact(total), cx, cy + 9);
        c.restore();
      },
    };

    var chart = new global.Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: rows.map(function (r) {
          return r.label || r.id;
        }),
        datasets: [
          {
            data: rows.map(function (r) {
              return Number(r.spent) || 0;
            }),
            backgroundColor: rows.map(function (r, idx) {
              return r.color || fallbackColors[idx % fallbackColors.length];
            }),
            borderColor: 'rgba(255, 255, 255, 0.92)',
            borderWidth: 3,
            hoverOffset: 7,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { padding: 12, font: { family: FONT_SANS, size: 11 } },
          },
          tooltip: {
            callbacks: {
              label: function (c) {
                var val = Number(c.parsed) || 0;
                var pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                return ' ' + c.label + ': ' + fmtInr(val) + ' (' + pct + '%)';
              },
            },
          },
        },
      },
      plugins: [centerTextPlugin],
    });
    registry[canvasId] = chart;
    return chart;
  }

  /* 3. Cumulative Daily Spend vs Ideal Pace & Projected (Estimate) */
  function renderDailyTrendChart(canvasId, dailySeries) {
    var ctx = prepareCanvas(canvasId);
    if (!ctx) return null;
    if (!dailySeries || !Array.isArray(dailySeries.labels) || dailySeries.labels.length === 0) {
      showFallback(canvasId, 'No daily spending data available for this month.', 'trendingUp');
      return null;
    }

    var cum = dailySeries.cumulativeExpense || [];
    var hasSpend = cum.some(function (v) {
      return v != null && v > 0;
    });
    if (!hasSpend) {
      showFallback(canvasId, 'Add expenses this month to visualize spending pace & projection.', 'trendingUp');
      return null;
    }

    var grad = makeVerticalGrad(
      ctx,
      'rgba(16, 185, 129, 0.24)',
      'rgba(139, 92, 246, 0.08)',
      'rgba(255, 255, 255, 0.0)',
      260
    );

    var datasets = [
      {
        label: 'Actual Cumulative',
        data: cum,
        borderColor: PALETTE.emeraldDeep,
        backgroundColor: grad,
        fill: true,
        tension: 0.36,
        borderWidth: 2.6,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: PALETTE.emerald,
        pointHoverBorderColor: '#ffffff',
        pointHoverBorderWidth: 2,
        spanGaps: false,
      },
    ];

    if (
      Array.isArray(dailySeries.idealPace) &&
      dailySeries.idealPace.some(function (v) {
        return v > 0;
      })
    ) {
      datasets.push({
        label: 'Ideal Budget Pace',
        data: dailySeries.idealPace,
        borderColor: 'rgba(100, 116, 139, 0.48)',
        borderDash: [5, 5],
        borderWidth: 1.6,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 3,
      });
    }

    if (
      Array.isArray(dailySeries.projectedExpense) &&
      dailySeries.projectedExpense.some(function (v) {
        return v != null;
      })
    ) {
      datasets.push({
        label: 'Projected (Estimate)',
        data: dailySeries.projectedExpense,
        borderColor: PALETTE.lavenderDeep,
        borderDash: [6, 4],
        borderWidth: 2.2,
        fill: false,
        tension: 0.2,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: PALETTE.lavender,
        pointHoverBorderColor: '#ffffff',
        pointHoverBorderWidth: 2,
        spanGaps: true,
      });
    }

    var chart = new global.Chart(ctx, {
      type: 'line',
      data: {
        labels: dailySeries.labels,
        datasets: datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end' },
          tooltip: {
            callbacks: {
              title: function (items) {
                if (!items.length) return '';
                var idx = items[0].dataIndex;
                var d = dailySeries.dates && dailySeries.dates[idx];
                return d && SW.utils ? SW.utils.formatDate(d) : 'Day ' + items[0].label;
              },
              label: function (c) {
                if (c.parsed.y == null) return null;
                return ' ' + c.dataset.label + ': ' + fmtInr(c.parsed.y);
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: PALETTE.muted,
              maxTicksLimit: 10,
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: baseGrid(),
            ticks: {
              color: PALETTE.muted,
              font: { family: FONT_MONO, size: 10.5 },
              callback: function (v) {
                return fmtCompact(v);
              },
            },
          },
        },
      },
    });
    registry[canvasId] = chart;
    return chart;
  }

  /* 4. Budget vs Actual (horizontal pill bars) */
  function renderBudgetVsActualChart(canvasId, categoryBreakdown) {
    var ctx = prepareCanvas(canvasId);
    if (!ctx) return null;
    var rows = (Array.isArray(categoryBreakdown) ? categoryBreakdown : []).filter(function (c) {
      return (Number(c.budget) || 0) > 0 || (Number(c.spent) || 0) > 0;
    });
    if (rows.length === 0) {
      showFallback(canvasId, 'Set category budgets or add expenses to see Budget vs Actual.', 'target');
      return null;
    }

    var actualColors = rows.map(function (r) {
      var b = Number(r.budget) || 0;
      var s = Number(r.spent) || 0;
      if (b <= 0) return s > 0 ? PALETTE.rose : PALETTE.slate;
      var pct = (s / b) * 100;
      if (pct >= 100) return PALETTE.rose;
      if (pct >= 75) return PALETTE.amber;
      return PALETTE.emerald;
    });

    var chart = new global.Chart(ctx, {
      type: 'bar',
      data: {
        labels: rows.map(function (r) {
          return r.label || r.id;
        }),
        datasets: [
          {
            label: 'Budget',
            data: rows.map(function (r) {
              return Number(r.budget) || 0;
            }),
            backgroundColor: 'rgba(148, 163, 184, 0.22)',
            borderColor: 'rgba(100, 116, 139, 0.28)',
            borderWidth: 1,
            borderRadius: 8,
            maxBarThickness: 15,
          },
          {
            label: 'Actual Spent',
            data: rows.map(function (r) {
              return Number(r.spent) || 0;
            }),
            backgroundColor: actualColors,
            borderRadius: 8,
            maxBarThickness: 15,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end' },
          tooltip: {
            callbacks: {
              label: function (c) {
                return ' ' + c.dataset.label + ': ' + fmtInr(c.parsed.x);
              },
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            border: { display: false },
            grid: baseGrid(),
            ticks: {
              color: PALETTE.muted,
              font: { family: FONT_MONO, size: 10.5 },
              callback: function (v) {
                return fmtCompact(v);
              },
            },
          },
          y: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: PALETTE.inkSoft, font: { family: FONT_SANS, size: 11.5, weight: '500' } },
          },
        },
      },
    });
    registry[canvasId] = chart;
    return chart;
  }

  /* 5. Cashflow / Balance Exhaustion Trajectory (Estimate) */
  function renderCashflowProjectionChart(canvasId, summary, dailySeries) {
    var ctx = prepareCanvas(canvasId);
    if (!ctx) return null;
    if (!summary || !dailySeries || !Array.isArray(dailySeries.labels) || dailySeries.labels.length === 0) {
      showFallback(canvasId, 'Add income & expenses to project your balance trajectory.', 'trendingDown');
      return null;
    }

    var totalIncome = Number(summary.income) || 0;
    var dailyInc = dailySeries.dailyIncome || [];
    var dailyExp = dailySeries.dailyExpense || [];
    var cumExp = dailySeries.cumulativeExpense || [];
    var projExp = dailySeries.projectedExpense || [];

    if (totalIncome <= 0 && (Number(summary.expenses) || 0) <= 0) {
      showFallback(canvasId, 'Record transactions to visualize projected cash flow (Estimate).', 'wallet');
      return null;
    }

    var runningBal = 0;
    var actualBalance = [];
    var projectedBalance = [];
    var lastActualIdx = -1;
    var zeroLine = dailySeries.labels.map(function () {
      return 0;
    });

    for (var i = 0; i < dailySeries.labels.length; i++) {
      var hasCum = cumExp[i] != null;
      if (hasCum) {
        runningBal += (Number(dailyInc[i]) || 0) - (Number(dailyExp[i]) || 0);
        actualBalance.push(Math.round(runningBal));
        projectedBalance.push(null);
        lastActualIdx = i;
      } else {
        actualBalance.push(null);
        var pExp = projExp[i];
        if (pExp != null && lastActualIdx >= 0) {
          var estDelta = pExp - (Number(cumExp[lastActualIdx]) || 0);
          projectedBalance.push(Math.round(actualBalance[lastActualIdx] - estDelta));
        } else {
          projectedBalance.push(null);
        }
      }
    }

    if (lastActualIdx >= 0 && lastActualIdx < dailySeries.labels.length - 1) {
      projectedBalance[lastActualIdx] = actualBalance[lastActualIdx];
    }

    var hasProj = projectedBalance.some(function (v) {
      return v != null;
    });

    var grad = makeVerticalGrad(
      ctx,
      'rgba(20, 184, 166, 0.24)',
      'rgba(16, 185, 129, 0.08)',
      'rgba(255, 255, 255, 0.0)',
      260
    );

    var datasets = [
      {
        label: 'Balance History',
        data: actualBalance,
        borderColor: PALETTE.teal,
        backgroundColor: grad,
        fill: true,
        tension: 0.34,
        borderWidth: 2.5,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: PALETTE.teal,
        pointHoverBorderColor: '#ffffff',
        pointHoverBorderWidth: 2,
      },
    ];

    if (hasProj) {
      datasets.push({
        label: 'Projected Balance (Estimate)',
        data: projectedBalance,
        borderColor: PALETTE.amber,
        borderDash: [6, 4],
        borderWidth: 2.2,
        fill: false,
        tension: 0.18,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: PALETTE.amber,
        pointHoverBorderColor: '#ffffff',
        pointHoverBorderWidth: 2,
        spanGaps: true,
      });
    }

    datasets.push({
      label: '₹0 Threshold',
      data: zeroLine,
      borderColor: 'rgba(225, 29, 72, 0.42)',
      borderDash: [3, 4],
      borderWidth: 1.25,
      fill: false,
      pointRadius: 0,
      pointHoverRadius: 0,
    });

    var chart = new global.Chart(ctx, {
      type: 'line',
      data: {
        labels: dailySeries.labels,
        datasets: datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end' },
          tooltip: {
            callbacks: {
              label: function (c) {
                if (c.parsed.y == null || c.dataset.label === '₹0 Threshold') return null;
                return ' ' + c.dataset.label + ': ' + fmtInr(c.parsed.y);
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: PALETTE.muted, maxTicksLimit: 10 },
          },
          y: {
            border: { display: false },
            grid: baseGrid(),
            ticks: {
              color: PALETTE.muted,
              font: { family: FONT_MONO, size: 10.5 },
              callback: function (v) {
                return fmtCompact(v);
              },
            },
          },
        },
      },
    });
    registry[canvasId] = chart;
    return chart;
  }

  /* 6. What-If Simulation Comparison Chart */
  function renderWhatIfComparisonChart(canvasId, simResult) {
    var ctx = prepareCanvas(canvasId);
    if (!ctx) return null;
    if (!simResult || !simResult.baselineSummary || !simResult.simulatedSummary) {
      showFallback(canvasId, 'Adjust sliders to compare Current vs Simulated outcomes.', 'sliders');
      return null;
    }

    var b = simResult.baselineSummary;
    var s = simResult.simulatedSummary;

    var simGrad = makeVerticalGrad(
      ctx,
      'rgba(16, 185, 129, 0.90)',
      'rgba(20, 184, 166, 0.78)',
      'rgba(139, 92, 246, 0.65)',
      260
    );

    var chart = new global.Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Income', 'Expenses', 'Balance', 'Projected Spend (Est.)'],
        datasets: [
          {
            label: 'Current',
            data: [
              Math.round(Number(b.income) || 0),
              Math.round(Number(b.expenses) || 0),
              Math.round(Number(b.balance) || 0),
              Math.round(Number(b.projectedMonthEndSpend) || 0),
            ],
            backgroundColor: 'rgba(148, 163, 184, 0.30)',
            borderColor: 'rgba(100, 116, 139, 0.32)',
            borderWidth: 1,
            borderRadius: 10,
            maxBarThickness: 32,
          },
          {
            label: 'Simulated (Estimate)',
            data: [
              Math.round(Number(s.income) || 0),
              Math.round(Number(s.expenses) || 0),
              Math.round(Number(s.balance) || 0),
              Math.round(Number(s.projectedMonthEndSpend) || 0),
            ],
            backgroundColor: simGrad,
            borderRadius: 10,
            maxBarThickness: 32,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 220 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end' },
          tooltip: {
            callbacks: {
              label: function (c) {
                return ' ' + c.dataset.label + ': ' + fmtInr(c.parsed.y);
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: PALETTE.inkSoft, font: { family: FONT_SANS, size: 11, weight: '500' } },
          },
          y: {
            border: { display: false },
            grid: baseGrid(),
            ticks: {
              color: PALETTE.muted,
              font: { family: FONT_MONO, size: 10.5 },
              callback: function (v) {
                return fmtCompact(v);
              },
            },
          },
        },
      },
    });
    registry[canvasId] = chart;
    return chart;
  }

  /* 7. Health Score 5-Factor Horizontal Breakdown Chart */
  function renderFactorScoresChart(canvasId, factors) {
    var ctx = prepareCanvas(canvasId);
    if (!ctx) return null;
    var rows = Array.isArray(factors) ? factors : [];
    if (rows.length === 0) {
      showFallback(canvasId, 'Add transactions to calculate your 5-factor Health Score.', 'shield');
      return null;
    }

    var pcts = rows.map(function (f) {
      var max = Number(f.maxScore) || Number(f.weight) || 1;
      var sc = Number(f.score) || 0;
      return Math.max(0, Math.min(100, Math.round((sc / max) * 100)));
    });

    var colors = pcts.map(function (p) {
      if (p >= 75) return PALETTE.emerald;
      if (p >= 50) return PALETTE.lavender;
      if (p >= 30) return PALETTE.amber;
      return PALETTE.rose;
    });

    var chart = new global.Chart(ctx, {
      type: 'bar',
      data: {
        labels: rows.map(function (f) {
          return f.label || f.id;
        }),
        datasets: [
          {
            label: 'Factor Score %',
            data: pcts,
            backgroundColor: colors,
            borderRadius: 10,
            maxBarThickness: 16,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (c) {
                var f = rows[c.dataIndex];
                if (!f) return '';
                var max = Number(f.maxScore) || Number(f.weight) || 0;
                return ' ' + (Number(f.score) || 0).toFixed(1) + ' / ' + max + ' pts (' + c.parsed.x + '%)';
              },
              afterLabel: function (c) {
                var f = rows[c.dataIndex];
                return f && f.detail ? ' ' + f.detail : '';
              },
            },
          },
        },
        scales: {
          x: {
            min: 0,
            max: 100,
            border: { display: false },
            grid: baseGrid(),
            ticks: {
              color: PALETTE.muted,
              font: { family: FONT_MONO, size: 10.5 },
              callback: function (v) {
                return v + '%';
              },
            },
          },
          y: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: PALETTE.inkSoft, font: { family: FONT_SANS, size: 11.5, weight: '500' } },
          },
        },
      },
    });
    registry[canvasId] = chart;
    return chart;
  }

  SW.charts = {
    destroy: destroy,
    destroyAll: destroyAll,
    renderIncomeExpenseChart: renderIncomeExpenseChart,
    renderCategoryDoughnut: renderCategoryDoughnut,
    renderDailyTrendChart: renderDailyTrendChart,
    renderBudgetVsActualChart: renderBudgetVsActualChart,
    renderCashflowProjectionChart: renderCashflowProjectionChart,
    renderWhatIfComparisonChart: renderWhatIfComparisonChart,
    renderFactorScoresChart: renderFactorScoresChart,
  };
})(window);
