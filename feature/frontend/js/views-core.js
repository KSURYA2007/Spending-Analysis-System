/* SpendWise – Liquid Finance Core Views: Editorial Bento Dashboard, Transactions, Budgets (window.SW.viewsCore) */
(function (global) {
  'use strict';

  var SW = (global.SW = global.SW || {});

  function esc(val) {
    return SW.utils && SW.utils.escapeHtml
      ? SW.utils.escapeHtml(val)
      : SW.ui.escapeHtml(val);
  }

  function money(val, showSign) {
    return SW.utils && SW.utils.formatCurrency
      ? SW.utils.formatCurrency(val, 'INR', !!showSign)
      : '₹' + Math.round(Number(val) || 0).toLocaleString('en-IN');
  }

  function getCategoryInfo(id) {
    var map = (SW.constants && SW.constants.CATEGORY_MAP) || {};
    return (
      map[id] || {
        id: id || 'other',
        label: id ? String(id).charAt(0).toUpperCase() + String(id).slice(1) : 'Other',
        color: '#64748b',
        icon: 'tag',
      }
    );
  }

  function notifyRefresh(ctx) {
    if (ctx && typeof ctx.refresh === 'function') {
      ctx.refresh();
    } else if (SW.app && typeof SW.app.refresh === 'function') {
      SW.app.refresh();
    }
  }

  function safeNavigate(ctx, view, options) {
    if (ctx && typeof ctx.navigate === 'function') {
      ctx.navigate(view, options);
    } else if (SW.app && typeof SW.app.navigate === 'function') {
      SW.app.navigate(view, options);
    }
  }

  function safeDeleteTx(id, title, ctx) {
    if (ctx && typeof ctx.deleteTx === 'function') {
      ctx.deleteTx(id);
      return;
    }
    SW.ui
      .confirmDialog({
        title: 'Delete Transaction',
        message:
          'Delete "' +
          (title || 'this transaction') +
          '"? This will update your balance, budgets, and risk score immediately.',
        confirmLabel: 'Delete',
        cancelLabel: 'Cancel',
        danger: true,
      })
      .then(function (confirmed) {
        if (!confirmed) return;
        if (ctx && ctx.state && SW.storage) {
          var next = SW.storage.deleteTransaction(ctx.state, id);
          if (SW.storage.save) SW.storage.save(next);
          ctx.state = next;
          SW.ui.toast('Transaction deleted', 'info');
          notifyRefresh(ctx);
        }
      });
  }

  function safeOpenTxModal(existingTx, prefillDate, ctx) {
    if (ctx && typeof ctx.openTxModal === 'function') {
      ctx.openTxModal(existingTx, prefillDate);
    } else {
      openTransactionModal(existingTx, prefillDate, ctx);
    }
  }

  /* =====================================================================
     ADD / EDIT TRANSACTION MODAL (Luminous Pearl-Glass)
     ===================================================================== */
  function openTransactionModal(existingTx, prefillDate, ctx) {
    var isEdit = !!(existingTx && existingTx.id);
    var tx = isEdit
      ? existingTx
      : {
          type: 'expense',
          title: '',
          amount: '',
          category: 'food',
          date:
            prefillDate ||
            (SW.utils && SW.utils.todayIso ? SW.utils.todayIso() : new Date().toISOString().slice(0, 10)),
          note: '',
          recurring: false,
        };

    var expCats = (SW.constants && SW.constants.EXPENSE_CATEGORIES) || [];
    var incCats = (SW.constants && SW.constants.INCOME_CATEGORIES) || [];

    function categoryOptionsHtml(type, selectedId) {
      var list = type === 'income' ? incCats : expCats;
      var found = list.some(function (c) {
        return c.id === selectedId;
      });
      var target = found ? selectedId : list[0] ? list[0].id : 'other';
      return list
        .map(function (c) {
          return (
            '<option value="' +
            esc(c.id) +
            '"' +
            (c.id === target ? ' selected' : '') +
            '>' +
            esc(c.label) +
            '</option>'
          );
        })
        .join('');
    }

    var bodyHtml =
      '<form id="sw-tx-form" novalidate>' +
      '  <div class="form-group" style="margin-bottom:14px;">' +
      '    <label class="form-label">Transaction Type</label>' +
      '    <div class="segmented" style="width:100%;">' +
      '      <button type="button" class="segmented-btn' +
      (tx.type !== 'income' ? ' active' : '') +
      '" data-tx-type="expense" style="flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;">' +
      SW.ui.icon('arrowDown', 14) +
      ' <span>Expense</span></button>' +
      '      <button type="button" class="segmented-btn' +
      (tx.type === 'income' ? ' active' : '') +
      '" data-tx-type="income" style="flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;">' +
      SW.ui.icon('arrowUp', 14) +
      ' <span>Income</span></button>' +
      '    </div>' +
      '    <input type="hidden" id="tx-type" name="type" value="' +
      esc(tx.type === 'income' ? 'income' : 'expense') +
      '" />' +
      '  </div>' +
      '  <div class="form-group" style="margin-bottom:14px;">' +
      '    <label class="form-label" for="tx-title">Title / Merchant</label>' +
      '    <input type="text" id="tx-title" class="form-control" maxlength="80" placeholder="e.g. Swiggy dinner, Monthly allowance, Sneakers" value="' +
      esc(tx.title || '') +
      '" required />' +
      '    <div class="form-error text-danger" id="err-tx-title" style="font-size:12px;margin-top:4px;"></div>' +
      '  </div>' +
      '  <div class="form-grid" style="margin-bottom:14px;">' +
      '    <div class="form-group">' +
      '      <label class="form-label" for="tx-amount">Amount (₹)</label>' +
      '      <input type="number" id="tx-amount" class="form-control tabular" min="1" step="0.01" placeholder="e.g. 450" value="' +
      esc(tx.amount !== '' && tx.amount != null ? tx.amount : '') +
      '" required />' +
      '      <div class="form-error text-danger" id="err-tx-amount" style="font-size:12px;margin-top:4px;"></div>' +
      '    </div>' +
      '    <div class="form-group">' +
      '      <label class="form-label" for="tx-category">Category</label>' +
      '      <select id="tx-category" class="form-control">' +
      categoryOptionsHtml(tx.type === 'income' ? 'income' : 'expense', tx.category) +
      '</select>' +
      '    </div>' +
      '  </div>' +
      '  <div class="form-grid" style="margin-bottom:14px;">' +
      '    <div class="form-group">' +
      '      <label class="form-label" for="tx-date">Date</label>' +
      '      <input type="date" id="tx-date" class="form-control" value="' +
      esc(tx.date || '') +
      '" required />' +
      '      <div class="form-error text-danger" id="err-tx-date" style="font-size:12px;margin-top:4px;"></div>' +
      '    </div>' +
      '    <div class="form-group" style="display:flex;align-items:flex-end;padding-bottom:6px;">' +
      '      <label class="row" style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;color:#334155;user-select:none;">' +
      '        <input type="checkbox" id="tx-recurring"' +
      (tx.recurring ? ' checked' : '') +
      ' style="accent-color:#059669;width:16px;height:16px;flex-shrink:0;" />' +
      '        <span style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap;">' +
      SW.ui.icon('repeat', 14) +
      ' <span>Recurring payment</span></span>' +
      '      </label>' +
      '    </div>' +
      '  </div>' +
      '  <div class="form-group">' +
      '    <label class="form-label" for="tx-note">Note <span class="muted">(optional)</span></label>' +
      '    <textarea id="tx-note" class="form-control" rows="2" maxlength="200" placeholder="Add context, order details, or reason...">' +
      esc(tx.note || '') +
      '</textarea>' +
      '  </div>' +
      '  <div id="err-tx-general" class="text-danger" style="font-size:12.5px;margin-top:8px;"></div>' +
      '</form>';

    var footerHtml =
      '<button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>' +
      '<button type="submit" form="sw-tx-form" class="btn btn-primary" id="btn-tx-submit">' +
      SW.ui.icon('check', 15) +
      ' ' +
      (isEdit ? 'Save Changes' : 'Add Transaction') +
      '</button>';

    SW.ui.openModal({
      title: isEdit ? 'Edit Transaction' : 'Add Transaction',
      subtitle: isEdit
        ? 'Update details — balance, Liquid Orbit, and risk pulse recalculate instantly.'
        : 'Saved privately in your browser via LocalStorage.',
      bodyHtml: bodyHtml,
      footerHtml: footerHtml,
      size: 'md',
      onMount: function (dialog, closeFn) {
        var form = dialog.querySelector('#sw-tx-form');
        var typeInput = dialog.querySelector('#tx-type');
        var catSelect = dialog.querySelector('#tx-category');
        var typeBtns = dialog.querySelectorAll('[data-tx-type]');

        for (var i = 0; i < typeBtns.length; i++) {
          typeBtns[i].addEventListener('click', function () {
            var nextType = this.getAttribute('data-tx-type');
            typeInput.value = nextType;
            for (var j = 0; j < typeBtns.length; j++) {
              typeBtns[j].classList.toggle('active', typeBtns[j].getAttribute('data-tx-type') === nextType);
            }
            catSelect.innerHTML = categoryOptionsHtml(nextType, catSelect.value);
          });
        }

        if (form) {
          form.addEventListener('submit', function (e) {
            e.preventDefault();
            var titleEl = dialog.querySelector('#tx-title');
            var amountEl = dialog.querySelector('#tx-amount');
            var dateEl = dialog.querySelector('#tx-date');
            var noteEl = dialog.querySelector('#tx-note');
            var recurEl = dialog.querySelector('#tx-recurring');

            var errTitle = dialog.querySelector('#err-tx-title');
            var errAmount = dialog.querySelector('#err-tx-amount');
            var errDate = dialog.querySelector('#err-tx-date');
            var errGen = dialog.querySelector('#err-tx-general');
            errTitle.textContent = '';
            errAmount.textContent = '';
            errDate.textContent = '';
            errGen.textContent = '';

            var title = (titleEl.value || '').trim();
            var amount = Number(amountEl.value);
            var date = (dateEl.value || '').trim();
            var type = typeInput.value === 'income' ? 'income' : 'expense';
            var category = catSelect.value || 'other';
            var note = (noteEl.value || '').trim();
            var recurring = !!recurEl.checked;

            var valid = true;
            if (!title) {
              errTitle.textContent = 'Please enter a short title or merchant name.';
              valid = false;
            }
            if (!isFinite(amount) || amount <= 0) {
              errAmount.textContent = 'Enter a valid amount greater than ₹0.';
              valid = false;
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
              errDate.textContent = 'Please choose a valid date.';
              valid = false;
            }
            if (!valid) return;

            try {
              var currentState =
                (SW.app && SW.app.getState ? SW.app.getState() : null) ||
                (ctx && ctx.state) ||
                SW.storage.load();
              var payload = {
                id: isEdit ? existingTx.id : undefined,
                type: type,
                title: title,
                amount: Math.round(amount * 100) / 100,
                category: category,
                date: date,
                note: note,
                recurring: recurring,
              };
              var updatedState = SW.storage.upsertTransaction(currentState, payload);
              if (SW.storage.save) SW.storage.save(updatedState);
              if (ctx) ctx.state = updatedState;

              closeFn('submit');
              SW.ui.toast(
                isEdit ? 'Transaction updated' : (type === 'income' ? 'Income' : 'Expense') + ' added',
                'success'
              );
              notifyRefresh(ctx);
            } catch (err) {
              errGen.textContent = err && err.message ? err.message : 'Could not save transaction.';
            }
          });
        }
      },
    });
  }

  /* =====================================================================
     DASHBOARD VIEW – ASYMMETRICAL EDITORIAL BENTO LAYOUT
     ===================================================================== */
  function renderDashboard(container, ctx) {
    if (!container) return;
    var state = (ctx && ctx.state) || {
      transactions: [],
      budgets: { total: 10000, categories: {} },
      mode: 'user',
      dismissedAlertIds: [],
    };
    var monthKey = (ctx && ctx.monthKey) || SW.utils.monthKey(SW.utils.todayIso());
    var summary =
      (ctx && ctx.summary) ||
      SW.analytics.getMonthlySummary(state.transactions, state.budgets, monthKey);
    var categories =
      (ctx && ctx.categories) ||
      SW.analytics.getCategoryBreakdown(state.transactions, monthKey, state.budgets);
    var dailySeries =
      (ctx && ctx.dailySeries) ||
      SW.analytics.getDailySeries(state.transactions, monthKey, summary.budgetTotal);
    var risk =
      (ctx && ctx.risk) || SW.risk.analyze(state.transactions, state.budgets, monthKey);

    var dismissedSet = {};
    (state.dismissedAlertIds || []).forEach(function (id) {
      dismissedSet[id] = true;
    });
    var activeAlerts = (risk && risk.alerts ? risk.alerts : []).filter(function (a) {
      return !dismissedSet[a.id] && a.ruleId !== 'info' && a.severity !== 'info';
    });

    var hasMonthData = summary.txCount > 0;
    var hasAnyData = (state.transactions || []).length > 0;
    var isDemo = state.mode === 'demo';
    var monthLabel = SW.utils.formatMonthLabel(monthKey);

    var user = (ctx && ctx.user) || null;
    var firstName =
      user && user.name
        ? String(user.name).trim().split(/\s+/)[0]
        : '';
    var bankAccount = user && user.bankAccount ? user.bankAccount : null;
    var bankPillHtml = '';
    if (bankAccount && bankAccount.bankName) {
      var acctLabel =
        SW.auth && typeof SW.auth.getAccountTypeLabel === 'function'
          ? SW.auth.getAccountTypeLabel(bankAccount.accountType)
          : String(bankAccount.accountType || 'Account');
      var bankIconSvg =
        '<svg class="sw-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M3 21h18"/><path d="M3 10h18"/><path d="M5 6l7-3 7 3"/><path d="M4 10v11"/><path d="M20 10v11"/><path d="M8 14v3"/><path d="M12 14v3"/><path d="M16 14v3"/>' +
        '</svg>';
      bankPillHtml =
        '<div class="bank-banner-row" style="margin-bottom:16px;">' +
        '  <div class="bank-pill">' +
        '    <span style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:10px;background:rgba(16,185,129,0.12);color:#059669;flex-shrink:0;">' +
        bankIconSvg +
        '</span>' +
        '    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">' +
        '      <strong style="font-size:13px;color:#0f172a;font-weight:700;">' +
        esc(bankAccount.bankName) +
        '</strong>' +
        '      <span class="muted" style="font-size:12px;">' +
        esc(acctLabel) +
        '</span>' +
        '      <span class="muted" aria-hidden="true" style="opacity:0.45;">·</span>' +
        '      <span class="tabular" style="font-size:12.5px;color:#334155;">Initial Balance <strong style="color:#0f172a;">' +
        money(bankAccount.initialBalance) +
        '</strong></span>' +
        '      <span class="badge badge-muted" style="font-size:10px;padding:2px 7px;">Demo</span>' +
        '    </div>' +
        '    <button type="button" class="btn btn-ghost btn-sm" data-action="edit-bank" style="margin-left:auto;padding:4px 9px;font-size:12px;display:inline-flex;align-items:center;gap:5px;">' +
        SW.ui.icon('edit', 12) +
        ' <span>Edit</span></button>' +
        '  </div>' +
        '</div>';
    }

    // Dormant sculptural empty state when no transactions exist anywhere
    if (!hasAnyData) {
      container.innerHTML =
        '<div style="margin-bottom:18px;">' +
        '  <h2 style="margin:0 0 4px;font-size:clamp(1.6rem,3vw,2.25rem);font-weight:700;letter-spacing:-0.03em;color:#0f172a;">' +
        (firstName
          ? 'Welcome back, <span style="font-family:\'Instrument Serif\',Georgia,serif;font-style:italic;font-weight:400;color:#059669;">' +
            esc(firstName) +
            '</span>.'
          : 'Your money, <span style="font-family:\'Instrument Serif\',Georgia,serif;font-style:italic;font-weight:400;color:#059669;">quietly</span> in focus.') +
        '</h2>' +
        '  <p class="muted" style="margin:0;font-size:14.5px;">' +
        (firstName
          ? 'Demo profile saved locally — add your first transaction or explore the sample student scenario.'
          : 'Track income &amp; spending, sense financial risk early, and simulate tomorrow — all privately in your browser.') +
        '</p>' +
        '</div>' +
        bankPillHtml +
        '<div class="bento-hero" style="margin-bottom:20px;">' +
        SW.ui.renderLiquidBalance({
          balance: 0,
          income: 0,
          expenses: 0,
          budgetTotal: (state.budgets && state.budgets.total) || 10000,
          budgetUsedPct: 0,
          monthLabel: monthLabel,
        }) +
        '  <section class="card card-glass health-sculpture" style="display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:14px;">' +
        SW.ui.renderHealthGauge({ score: 0, isEmpty: true, hasData: false }, 168) +
        '    <div>' +
        '      <div style="font-weight:700;color:#0f172a;font-size:15px;">Ready when you are</div>' +
        '      <div class="muted" style="font-size:12.5px;margin-top:3px;">Load the sample student scenario or add your first record.</div>' +
        '    </div>' +
        '  </section>' +
        '</div>' +
        SW.ui.renderEmptyState({
          icon: 'sparkles',
          title: 'Begin with Liquid Finance',
          description:
            'Explore a live college student scenario with overspending, impulse, and subscription signals — or start clean with your own transactions.',
          primaryLabel: 'Try Demo Mode (Student Scenario)',
          primaryId: 'dash-btn-load-demo',
          secondaryLabel: '+ Add First Transaction',
          secondaryId: 'dash-btn-add-first',
        });

      var demoBtn = container.querySelector('#dash-btn-load-demo');
      var addBtn = container.querySelector('#dash-btn-add-first');
      if (demoBtn) {
        demoBtn.addEventListener('click', function () {
          if (ctx && typeof ctx.loadDemo === 'function') ctx.loadDemo();
        });
      }
      if (addBtn) {
        addBtn.addEventListener('click', function () {
          safeOpenTxModal(null, null, ctx);
        });
      }
      var emptyEditBankBtn = container.querySelector('[data-action="edit-bank"]');
      if (emptyEditBankBtn) {
        emptyEditBankBtn.addEventListener('click', function () {
          if (ctx && typeof ctx.openBankModal === 'function') ctx.openBankModal();
        });
      }
      return;
    }

    var html = '';

    // Concise editorial greeting / status whisper
    html +=
      '<div class="row-between" style="gap:12px;flex-wrap:wrap;margin-bottom:14px;">' +
      '  <div>' +
      '    <h2 style="margin:0;font-size:clamp(1.35rem,2.3vw,1.8rem);font-weight:700;letter-spacing:-0.028em;color:#0f172a;">' +
      (firstName
        ? 'Welcome back, ' +
          esc(firstName) +
          ' · <span style="font-family:\'Instrument Serif\',Georgia,serif;font-style:italic;font-weight:400;color:#059669;">' +
          esc(monthLabel) +
          '</span>'
        : 'Financial flow for <span style="font-family:\'Instrument Serif\',Georgia,serif;font-style:italic;font-weight:400;color:#059669;">' +
          esc(monthLabel) +
          '</span>') +
      '    </h2>' +
      '    <p class="muted" style="margin:3px 0 0;font-size:13px;">' +
      (isDemo
        ? 'Exploring Demo Mode — sample student scenario (₹12k income, ₹10k budget, recurring &amp; impulse signals).'
        : hasMonthData
        ? summary.txCount + ' record' + (summary.txCount === 1 ? '' : 's') + ' tracked · ' + activeAlerts.length + ' active risk signal' + (activeAlerts.length === 1 ? '' : 's') + (firstName ? ' · Demo profile saved locally' : '')
        : 'No transactions recorded in ' + esc(monthLabel) + ' yet.') +
      '</p>' +
      '  </div>' +
      '  <div class="row" style="gap:8px;flex-wrap:wrap;">' +
      (isDemo
        ? '<button type="button" class="btn btn-secondary btn-sm" id="dash-btn-sim">What-If Studio ' +
          SW.ui.icon('chevronRight', 14) +
          '</button>'
        : !hasMonthData
        ? '<button type="button" class="btn btn-primary btn-sm" id="dash-btn-add-month">' +
          SW.ui.icon('plus', 14) +
          ' Add Transaction</button>'
        : '<button type="button" class="btn btn-secondary btn-sm" data-dash-nav="simulator">' +
          SW.ui.icon('sliders', 14) +
          ' Simulate</button>') +
      '  </div>' +
      '</div>' +
      bankPillHtml;

    // ROW 1 (.bento-hero): Liquid Balance Vessel (1.45fr) | Financial Health Sculpture (1fr)
    var hs = (risk && risk.healthScore) || null;
    var topFactors = hs && Array.isArray(hs.factors) ? hs.factors.slice(0, 3) : [];

    html +=
      '<div class="bento-hero" style="margin-bottom:20px;">' +
      SW.ui.renderLiquidBalance({
        balance: summary.balance,
        income: summary.income,
        expenses: summary.expenses,
        budgetTotal: summary.budgetTotal,
        budgetUsedPct: summary.budgetUsedPct,
        remainingDays: summary.remainingDays,
        daysUntilExhaustion: summary.daysUntilExhaustion,
        isCurrentMonth: summary.isCurrentMonth,
        monthLabel: monthLabel,
      }) +
      '  <section class="card card-glass health-sculpture" style="display:flex;flex-direction:column;">' +
      '    <div class="card-header" style="margin-bottom:6px;">' +
      '      <div>' +
      '        <h3 class="card-title">Financial Health</h3>' +
      '        <p class="card-subtitle">5-factor sculpture ' + SW.ui.estimateBadge('Estimate') + '</p>' +
      '      </div>' +
      '      <button type="button" class="btn btn-ghost btn-sm" data-dash-nav="risks">Details ' +
      SW.ui.icon('chevronRight', 14) +
      '</button>' +
      '    </div>' +
      '    <div style="margin:6px 0 14px;">' +
      SW.ui.renderHealthGauge(hs, 168) +
      '    </div>' +
      '    <div class="stack" style="gap:9px;margin-top:auto;">' +
      topFactors
        .map(function (f) {
          var max = Number(f.maxScore) || Number(f.weight) || 1;
          var pct = Math.max(0, Math.min(100, Math.round(((Number(f.score) || 0) / max) * 100)));
          var fill =
            pct >= 75
              ? 'linear-gradient(90deg, #10b981, #7c3aed)'
              : pct >= 50
              ? 'linear-gradient(90deg, #f59e0b, #8b5cf6)'
              : 'linear-gradient(90deg, #f43f5e, #e11d48)';
          return (
            '<div class="factor-row">' +
            '  <div class="row-between" style="font-size:12px;margin-bottom:4px;">' +
            '    <span style="color:#334155;font-weight:500;">' +
            esc(f.label) +
            '</span>' +
            '    <span class="tabular muted" style="font-size:11.5px;">' +
            Math.round(Number(f.score) || 0) +
            '/' +
            max +
            '</span>' +
            '  </div>' +
            '  <div class="progress-track" style="height:5px;"><div class="progress-fill" style="width:' +
            pct +
            '%;background:' +
            fill +
            ';"></div></div>' +
            '</div>'
          );
        })
        .join('') +
      '    </div>' +
      '  </section>' +
      '</div>';

    // ROW 2 (.bento-split): Spending Orbit (1fr) | Risk Pulse (1.35fr)
    var riskForPulse = Object.assign({}, risk, { alerts: activeAlerts });
    html +=
      '<div class="bento-split" style="margin-bottom:20px;">' +
      '  <section class="card card-glass">' +
      '    <div class="card-header" style="margin-bottom:6px;">' +
      '      <div>' +
      '        <h3 class="card-title">Spending Orbit</h3>' +
      '        <p class="card-subtitle">Hover or tap any orb to inspect</p>' +
      '      </div>' +
      '      <button type="button" class="btn btn-ghost btn-sm" data-dash-nav="heatmap">Heatmap ' +
      SW.ui.icon('chevronRight', 14) +
      '</button>' +
      '    </div>' +
      SW.ui.renderSpendingOrbit(categories, summary.expenses, { idPrefix: 'dash-orbit' }) +
      '  </section>' +
      '  <section class="card card-glass">' +
      '    <div class="card-header" style="margin-bottom:6px;">' +
      '      <div>' +
      '        <h3 class="card-title">Risk Pulse</h3>' +
      '        <p class="card-subtitle">' +
      activeAlerts.length +
      ' active alert' +
      (activeAlerts.length === 1 ? '' : 's') +
      ' detected locally</p>' +
      '      </div>' +
      '      <button type="button" class="btn btn-ghost btn-sm" data-dash-nav="risks">Risk Center ' +
      SW.ui.icon('chevronRight', 14) +
      '</button>' +
      '    </div>' +
      SW.ui.renderRiskPulse(riskForPulse, { compact: true, idPrefix: 'dash-pulse' }) +
      '  </section>' +
      '</div>';

    // ROW 3 (.bento-pair): Spending Trend & Pace (1.35fr) | Recent Activity & Budget Pulse (1fr)
    var monthTxs = SW.analytics.filterByMonth(state.transactions, monthKey);
    var recentTxs = monthTxs
      .slice()
      .sort(function (a, b) {
        return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
      })
      .slice(0, 6);
    var topBudgetCats = (categories || [])
      .filter(function (c) {
        return c.budget > 0 || c.spent > 0;
      })
      .slice(0, 3);
    var estProjNote =
      summary.projectedMonthEndSpend > 0
        ? 'Projected month-end: <strong class="tabular" style="color:#0f172a;">' +
          money(summary.projectedMonthEndSpend) +
          '</strong>'
        : 'Actual spend vs ideal budget pace';

    html +=
      '<div class="bento-pair">' +
      '  <section class="card card-glass">' +
      '    <div class="card-header">' +
      '      <div>' +
      '        <h3 class="card-title">Spending Trend &amp; Pace</h3>' +
      '        <p class="card-subtitle">' +
      estProjNote +
      ' ' +
      SW.ui.estimateBadge('Estimate') +
      '</p>' +
      '      </div>' +
      '      <button type="button" class="btn btn-ghost btn-sm" data-dash-nav="analytics">Analytics ' +
      SW.ui.icon('chevronRight', 14) +
      '</button>' +
      '    </div>' +
      '    <div class="chart-box" style="height:285px;position:relative;"><canvas id="dash-trend-chart"></canvas></div>' +
      '  </section>' +
      '  <section class="card card-glass" style="display:flex;flex-direction:column;">' +
      '    <div class="card-header" style="margin-bottom:8px;">' +
      '      <div>' +
      '        <h3 class="card-title">Recent Activity</h3>' +
      '        <p class="card-subtitle">Latest entries &amp; budget pulse</p>' +
      '      </div>' +
      '      <button type="button" class="btn btn-ghost btn-sm" data-dash-nav="transactions">Ledger ' +
      SW.ui.icon('chevronRight', 14) +
      '</button>' +
      '    </div>' +
      '    <div class="stack" style="gap:0;">' +
      (recentTxs.length > 0
        ? recentTxs
            .map(function (tx) {
              var cat = getCategoryInfo(tx.category);
              var isInc = tx.type === 'income';
              return (
                '<div class="row-between" style="padding:10px 0;border-bottom:1px solid rgba(15,23,42,0.06);gap:10px;">' +
                '  <div class="row" style="gap:10px;min-width:0;">' +
                '    <span style="width:32px;height:32px;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;background:' +
                esc(cat.color) +
                '1a;color:' +
                esc(cat.color) +
                ';">' +
                SW.ui.icon(cat.icon || cat.id, 15) +
                '</span>' +
                '    <div style="min-width:0;">' +
                '      <div style="font-size:13.5px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:190px;">' +
                esc(tx.title) +
                '</div>' +
                '      <div class="muted" style="font-size:11.5px;">' +
                esc(SW.utils.formatShortDate(tx.date)) +
                ' · ' +
                esc(cat.label) +
                (tx.recurring ? ' · Recurring' : '') +
                '</div>' +
                '    </div>' +
                '  </div>' +
                '  <div class="row" style="gap:4px;flex-shrink:0;">' +
                '    <span class="tabular ' +
                (isInc ? 'text-emerald' : '') +
                '" style="font-weight:700;font-size:13.5px;' +
                (isInc ? '' : 'color:#0f172a;') +
                '">' +
                (isInc ? '+' : '-') +
                money(tx.amount) +
                '</span>' +
                '    <button type="button" class="btn btn-ghost btn-icon btn-sm" data-dash-edit="' +
                esc(tx.id) +
                '" aria-label="Edit transaction" title="Edit">' +
                SW.ui.icon('edit', 13) +
                '</button>' +
                '    <button type="button" class="btn btn-ghost btn-icon btn-sm muted" data-dash-delete="' +
                esc(tx.id) +
                '" aria-label="Delete transaction" title="Delete">' +
                SW.ui.icon('trash', 13) +
                '</button>' +
                '  </div>' +
                '</div>'
              );
            })
            .join('')
        : '<p class="muted" style="font-size:13px;padding:18px 0;">No transactions recorded for this month.</p>') +
      '    </div>' +
      (topBudgetCats.length > 0
        ? '    <div style="margin-top:auto;padding-top:14px;">' +
          '      <div class="row-between" style="margin-bottom:8px;">' +
          '        <span class="mono muted" style="font-size:10px;letter-spacing:0.08em;text-transform:uppercase;font-weight:600;">Budget Pulse</span>' +
          '        <button type="button" class="btn btn-ghost btn-sm" data-dash-nav="budgets" style="padding:2px 6px;font-size:11.5px;">Manage ' +
          SW.ui.icon('chevronRight', 12) +
          '</button>' +
          '      </div>' +
          '      <div class="stack" style="gap:7px;">' +
          topBudgetCats
            .map(function (c) {
              var b = Number(c.budget) || 0;
              var s = Number(c.spent) || 0;
              var p = b > 0 ? Math.min(100, Math.round((s / b) * 100)) : s > 0 ? 100 : 0;
              var bar =
                p >= 100
                  ? 'linear-gradient(90deg,#f43f5e,#e11d48)'
                  : p >= 75
                  ? 'linear-gradient(90deg,#f59e0b,#d97706)'
                  : 'linear-gradient(90deg,#10b981,#7c3aed)';
              return (
                '<div>' +
                '  <div class="row-between" style="font-size:11.5px;margin-bottom:3px;">' +
                '    <span style="color:#334155;font-weight:500;">' +
                esc(c.label) +
                '</span>' +
                '    <span class="tabular muted">' +
                money(s) +
                (b > 0 ? ' / ' + money(b) : '') +
                '</span>' +
                '  </div>' +
                '  <div class="progress-track" style="height:4px;"><div class="progress-fill" style="width:' +
                p +
                '%;background:' +
                bar +
                ';"></div></div>' +
                '</div>'
              );
            })
            .join('') +
          '      </div>' +
          '    </div>'
        : '') +
      '  </section>' +
      '</div>';

    container.innerHTML = html;

    // Render light-theme Trend chart
    SW.charts.renderDailyTrendChart('dash-trend-chart', dailySeries);

    // Bind interactive Spending Orbit & Risk Pulse
    SW.ui.bindSpendingOrbit(container, categories, function (cat) {
      safeNavigate(ctx, 'transactions', { txFilters: { category: cat.id, type: 'expense' } });
    });
    SW.ui.bindRiskPulse(container, activeAlerts, {
      compact: true,
      onViewTx: function (alert, meta) {
        if (meta && meta.txIds && meta.txIds.length > 0) {
          safeNavigate(ctx, 'transactions', { txFilters: { txIds: meta.txIds } });
        } else if (meta && meta.category) {
          safeNavigate(ctx, 'transactions', { txFilters: { category: meta.category } });
        } else {
          safeNavigate(ctx, 'transactions');
        }
      },
      onNavigate: function (view) {
        safeNavigate(ctx, view);
      },
    });

    // Wire Dashboard buttons
    var editBankBtn = container.querySelector('[data-action="edit-bank"]');
    if (editBankBtn) {
      editBankBtn.addEventListener('click', function () {
        if (ctx && typeof ctx.openBankModal === 'function') ctx.openBankModal();
      });
    }
    var simBtn = container.querySelector('#dash-btn-sim');
    if (simBtn) simBtn.addEventListener('click', function () { safeNavigate(ctx, 'simulator'); });
    var addMonthBtn = container.querySelector('#dash-btn-add-month');
    if (addMonthBtn) addMonthBtn.addEventListener('click', function () { safeOpenTxModal(null, null, ctx); });
    container.querySelectorAll('[data-dash-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        safeNavigate(ctx, btn.getAttribute('data-dash-nav'));
      });
    });
    container.querySelectorAll('[data-dash-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-dash-edit');
        var found = (state.transactions || []).find(function (t) { return t.id === id; });
        if (found) safeOpenTxModal(found, null, ctx);
      });
    });
    container.querySelectorAll('[data-dash-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-dash-delete');
        var found = (state.transactions || []).find(function (t) { return t.id === id; });
        safeDeleteTx(id, found ? found.title : '', ctx);
      });
    });
  }

  /* =====================================================================
     TRANSACTIONS VIEW – EDITORIAL HAIRLINE LEDGER
     ===================================================================== */
  var localTxFilters = {
    search: '',
    type: 'all',
    category: 'all',
    recurringOnly: false,
    sort: 'newest',
  };

  function getActiveTxFilters(ctx) {
    if (ctx && ctx.txFilters && typeof ctx.txFilters === 'object') {
      return ctx.txFilters;
    }
    return localTxFilters;
  }

  function renderTransactions(container, ctx) {
    if (!container) return;
    var state = (ctx && ctx.state) || { transactions: [] };
    var monthKey = (ctx && ctx.monthKey) || SW.utils.monthKey(SW.utils.todayIso());
    var monthLabel = SW.utils.formatMonthLabel(monthKey);
    var filters = getActiveTxFilters(ctx);
    if (!filters.sort) filters.sort = 'newest';
    if (!filters.type) filters.type = 'all';
    if (!filters.category) filters.category = 'all';

    var monthTxs = SW.analytics.filterByMonth(state.transactions, monthKey);
    var allCats = (SW.constants && SW.constants.EXPENSE_CATEGORIES ? SW.constants.EXPENSE_CATEGORIES : []).concat(
      SW.constants && SW.constants.INCOME_CATEGORIES
        ? SW.constants.INCOME_CATEGORIES.filter(function (ic) { return ic.id !== 'other'; })
        : []
    );

    function computeFiltered() {
      var q = String(filters.search || '').trim().toLowerCase();
      var list = monthTxs.filter(function (tx) {
        if (filters.type !== 'all' && tx.type !== filters.type) return false;
        if (filters.category !== 'all' && tx.category !== filters.category) return false;
        if (filters.recurringOnly && !tx.recurring) return false;
        if (Array.isArray(filters.txIds) && filters.txIds.length > 0 && filters.txIds.indexOf(tx.id) === -1) {
          return false;
        }
        if (q) {
          var cat = getCategoryInfo(tx.category);
          var hay = ((tx.title || '') + ' ' + (tx.note || '') + ' ' + (cat.label || '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      list.sort(function (a, b) {
        if (filters.sort === 'oldest') return a.date > b.date ? 1 : a.date < b.date ? -1 : 0;
        if (filters.sort === 'highest') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
        if (filters.sort === 'lowest') return (Number(a.amount) || 0) - (Number(b.amount) || 0);
        return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
      });
      return list;
    }

    function renderRowsAndSummary() {
      var filtered = computeFiltered();
      var inc = 0;
      var exp = 0;
      filtered.forEach(function (t) {
        if (t.type === 'income') inc += Number(t.amount) || 0;
        else exp += Number(t.amount) || 0;
      });
      var net = inc - exp;

      var summaryHost = container.querySelector('#tx-summary-pills');
      if (summaryHost) {
        summaryHost.innerHTML =
          '<span class="chip" style="cursor:default;">Showing <strong class="tabular" style="color:#0f172a;">' +
          filtered.length +
          '</strong> of ' +
          monthTxs.length +
          '</span>' +
          '<span class="chip" style="cursor:default;">Income: <strong class="tabular text-emerald">' +
          money(inc) +
          '</strong></span>' +
          '<span class="chip" style="cursor:default;">Expenses: <strong class="tabular text-danger">' +
          money(exp) +
          '</strong></span>' +
          '<span class="chip" style="cursor:default;">Net: <strong class="tabular ' +
          (net >= 0 ? 'text-emerald' : 'text-danger') +
          '">' +
          (net >= 0 ? '+' : '-') +
          money(Math.abs(net)) +
          '</strong></span>';
      }

      var highlightChip = container.querySelector('#tx-highlight-banner');
      if (highlightChip) {
        if (Array.isArray(filters.txIds) && filters.txIds.length > 0) {
          highlightChip.classList.remove('hidden');
          highlightChip.innerHTML =
            '<span>Filtered to <strong>' +
            filters.txIds.length +
            '</strong> transaction(s) linked to a Risk Alert.</span>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="tx-clear-ids">Clear Filter</button>';
          var clearBtn = highlightChip.querySelector('#tx-clear-ids');
          if (clearBtn) {
            clearBtn.addEventListener('click', function () {
              delete filters.txIds;
              renderRowsAndSummary();
            });
          }
        } else {
          highlightChip.classList.add('hidden');
          highlightChip.innerHTML = '';
        }
      }

      var tableHost = container.querySelector('#tx-table-host');
      if (!tableHost) return;

      if (filtered.length === 0) {
        tableHost.innerHTML =
          '<div style="text-align:center;padding:42px 18px;">' +
          '<div style="color:#94a3b8;margin-bottom:10px;">' +
          SW.ui.icon('search', 28) +
          '</div>' +
          '<div style="color:#0f172a;font-weight:600;margin-bottom:4px;">' +
          (monthTxs.length === 0 ? 'No transactions in ' + esc(monthLabel) : 'No matching transactions') +
          '</div>' +
          '<p class="muted" style="font-size:13px;margin:0 0 14px;">' +
          (monthTxs.length === 0
            ? 'Start tracking your money by adding an income or expense record.'
            : 'Try clearing your search or changing the filters.') +
          '</p>' +
          (monthTxs.length === 0
            ? '<button type="button" class="btn btn-primary btn-sm" id="tx-empty-add">' +
              SW.ui.icon('plus', 14) +
              ' Add Transaction</button>'
            : '<button type="button" class="btn btn-secondary btn-sm" id="tx-empty-reset">Reset Filters</button>') +
          '</div>';
        var emptyAdd = tableHost.querySelector('#tx-empty-add');
        if (emptyAdd) emptyAdd.addEventListener('click', function () { safeOpenTxModal(null, null, ctx); });
        var emptyReset = tableHost.querySelector('#tx-empty-reset');
        if (emptyReset) {
          emptyReset.addEventListener('click', function () {
            filters.search = '';
            filters.type = 'all';
            filters.category = 'all';
            filters.recurringOnly = false;
            delete filters.txIds;
            renderTransactions(container, ctx);
          });
        }
        return;
      }

      tableHost.innerHTML =
        '<div class="table-wrap">' +
        '  <table class="data-table">' +
        '    <thead>' +
        '      <tr>' +
        '        <th>Date</th>' +
        '        <th>Transaction</th>' +
        '        <th>Category</th>' +
        '        <th style="text-align:right;">Amount</th>' +
        '        <th style="text-align:right;width:96px;">Actions</th>' +
        '      </tr>' +
        '    </thead>' +
        '    <tbody>' +
        filtered
          .map(function (tx) {
            var cat = getCategoryInfo(tx.category);
            var isInc = tx.type === 'income';
            return (
              '<tr>' +
              '  <td class="tabular muted" style="white-space:nowrap;">' +
              esc(SW.utils.formatShortDate(tx.date)) +
              '</td>' +
              '  <td>' +
              '    <div style="font-weight:600;color:#0f172a;">' +
              esc(tx.title) +
              (tx.recurring
                ? ' <span class="badge badge-muted" style="margin-left:6px;font-size:10.5px;">' +
                  SW.ui.icon('repeat', 10) +
                  ' Recurring</span>'
                : '') +
              '</div>' +
              (tx.note
                ? '    <div class="muted" style="font-size:12px;margin-top:2px;max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
                  esc(tx.note) +
                  '</div>'
                : '') +
              '  </td>' +
              '  <td>' +
              '    <span class="badge" style="background:' +
              esc(cat.color) +
              '18;color:' +
              esc(cat.color) +
              ';border:1px solid ' +
              esc(cat.color) +
              '36;">' +
              SW.ui.icon(cat.icon || cat.id, 12) +
              ' ' +
              esc(cat.label) +
              '</span>' +
              '  </td>' +
              '  <td class="tabular" style="text-align:right;font-weight:700;white-space:nowrap;">' +
              '    <span style="color:' +
              (isInc ? '#047857' : '#0f172a') +
              ';">' +
              (isInc ? '+' : '-') +
              money(tx.amount) +
              '</span>' +
              '  </td>' +
              '  <td style="text-align:right;white-space:nowrap;">' +
              '    <button type="button" class="btn btn-ghost btn-icon btn-sm" data-tx-edit="' +
              esc(tx.id) +
              '" title="Edit" aria-label="Edit transaction">' +
              SW.ui.icon('edit', 14) +
              '</button>' +
              '    <button type="button" class="btn btn-ghost btn-icon btn-sm muted" data-tx-delete="' +
              esc(tx.id) +
              '" title="Delete" aria-label="Delete transaction">' +
              SW.ui.icon('trash', 14) +
              '</button>' +
              '  </td>' +
              '</tr>'
            );
          })
          .join('') +
        '    </tbody>' +
        '  </table>' +
        '</div>';

      tableHost.querySelectorAll('[data-tx-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-tx-edit');
          var found = (state.transactions || []).find(function (t) { return t.id === id; });
          if (found) safeOpenTxModal(found, null, ctx);
        });
      });
      tableHost.querySelectorAll('[data-tx-delete]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-tx-delete');
          var found = (state.transactions || []).find(function (t) { return t.id === id; });
          safeDeleteTx(id, found ? found.title : '', ctx);
        });
      });
    }

    container.innerHTML =
      '<div class="card card-glass" style="margin-bottom:18px;">' +
      '  <div class="row-between" style="gap:12px;flex-wrap:wrap;margin-bottom:14px;">' +
      '    <div>' +
      '      <h3 class="card-title">Ledger · <span style="font-family:\'Instrument Serif\',Georgia,serif;font-style:italic;font-weight:400;color:#059669;font-size:1.15em;">' +
      esc(monthLabel) +
      '</span></h3>' +
      '      <p class="card-subtitle">Minimal hairline ledger — search, filter, or export anytime</p>' +
      '    </div>' +
      '    <div class="row" style="gap:8px;flex-wrap:wrap;">' +
      '      <button type="button" class="btn btn-secondary btn-sm" id="tx-btn-export-csv">' +
      SW.ui.icon('download', 14) +
      ' Export CSV</button>' +
      '      <button type="button" class="btn btn-primary btn-sm" id="tx-btn-add">' +
      SW.ui.icon('plus', 14) +
      ' Add Transaction</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="row" id="tx-summary-pills" style="gap:8px;flex-wrap:wrap;margin-bottom:14px;"></div>' +
      '  <div id="tx-highlight-banner" class="hidden row-between" style="padding:9px 14px;margin-bottom:12px;border-radius:14px;background:rgba(245,158,11,0.10);border:1px solid rgba(217,119,6,0.22);font-size:12.5px;color:#92400e;"></div>' +
      '  <div class="filter-bar">' +
      '    <div style="position:relative;flex:1;min-width:190px;">' +
      '      <span style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:#94a3b8;pointer-events:none;">' +
      SW.ui.icon('search', 15) +
      '</span>' +
      '      <input type="search" id="tx-search" class="form-control" placeholder="Search title, note, category..." value="' +
      esc(filters.search || '') +
      '" style="padding-left:36px;" />' +
      '    </div>' +
      '    <div class="segmented" role="tablist" aria-label="Transaction type">' +
      '      <button type="button" class="segmented-btn' +
      (filters.type === 'all' ? ' active' : '') +
      '" data-filter-type="all">All</button>' +
      '      <button type="button" class="segmented-btn' +
      (filters.type === 'income' ? ' active' : '') +
      '" data-filter-type="income">Income</button>' +
      '      <button type="button" class="segmented-btn' +
      (filters.type === 'expense' ? ' active' : '') +
      '" data-filter-type="expense">Expense</button>' +
      '    </div>' +
      '    <select id="tx-filter-cat" class="form-control" style="width:auto;min-width:142px;" aria-label="Filter by category">' +
      '      <option value="all"' +
      (filters.category === 'all' ? ' selected' : '') +
      '>All Categories</option>' +
      allCats
        .map(function (c) {
          return (
            '<option value="' +
            esc(c.id) +
            '"' +
            (filters.category === c.id ? ' selected' : '') +
            '>' +
            esc(c.label) +
            '</option>'
          );
        })
        .join('') +
      '    </select>' +
      '    <select id="tx-sort" class="form-control" style="width:auto;min-width:136px;" aria-label="Sort transactions">' +
      '      <option value="newest"' +
      (filters.sort === 'newest' ? ' selected' : '') +
      '>Newest First</option>' +
      '      <option value="oldest"' +
      (filters.sort === 'oldest' ? ' selected' : '') +
      '>Oldest First</option>' +
      '      <option value="highest"' +
      (filters.sort === 'highest' ? ' selected' : '') +
      '>Highest Amount</option>' +
      '      <option value="lowest"' +
      (filters.sort === 'lowest' ? ' selected' : '') +
      '>Lowest Amount</option>' +
      '    </select>' +
      '    <button type="button" class="chip' +
      (filters.recurringOnly ? ' active' : '') +
      '" id="tx-filter-recurring">' +
      SW.ui.icon('repeat', 13) +
      ' Recurring</button>' +
      '  </div>' +
      '</div>' +
      '<div class="card card-glass" id="tx-table-host" style="padding:8px 18px;"></div>';

    renderRowsAndSummary();

    var searchInput = container.querySelector('#tx-search');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        filters.search = this.value;
        renderRowsAndSummary();
      });
    }
    container.querySelectorAll('[data-filter-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filters.type = btn.getAttribute('data-filter-type');
        container.querySelectorAll('[data-filter-type]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderRowsAndSummary();
      });
    });
    var catSelect = container.querySelector('#tx-filter-cat');
    if (catSelect) {
      catSelect.addEventListener('change', function () {
        filters.category = this.value;
        renderRowsAndSummary();
      });
    }
    var sortSelect = container.querySelector('#tx-sort');
    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        filters.sort = this.value;
        renderRowsAndSummary();
      });
    }
    var recBtn = container.querySelector('#tx-filter-recurring');
    if (recBtn) {
      recBtn.addEventListener('click', function () {
        filters.recurringOnly = !filters.recurringOnly;
        recBtn.classList.toggle('active', filters.recurringOnly);
        renderRowsAndSummary();
      });
    }
    var addBtn = container.querySelector('#tx-btn-add');
    if (addBtn) addBtn.addEventListener('click', function () { safeOpenTxModal(null, null, ctx); });
    var exportBtn = container.querySelector('#tx-btn-export-csv');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var list = computeFiltered();
        if (list.length === 0) {
          SW.ui.toast('No transactions to export.', 'warning');
          return;
        }
        var csv = SW.storage.exportTransactionsCSV(list);
        SW.utils.downloadFile('spendwise-transactions-' + monthKey + '.csv', csv, 'text/csv;charset=utf-8;');
        SW.ui.toast('Exported ' + list.length + ' transactions as CSV', 'success');
      });
    }
  }

  /* =====================================================================
     BUDGETS VIEW – SCULPTURAL VESSEL + 2-COL CATEGORY BUDGETS
     ===================================================================== */
  function renderBudgets(container, ctx) {
    if (!container) return;
    var state = (ctx && ctx.state) || { transactions: [], budgets: SW.constants.DEFAULT_BUDGETS };
    var monthKey = (ctx && ctx.monthKey) || SW.utils.monthKey(SW.utils.todayIso());
    var monthLabel = SW.utils.formatMonthLabel(monthKey);
    var summary =
      (ctx && ctx.summary) ||
      SW.analytics.getMonthlySummary(state.transactions, state.budgets, monthKey);
    var categories =
      (ctx && ctx.categories) ||
      SW.analytics.getCategoryBreakdown(state.transactions, monthKey, state.budgets);

    var budgets = state.budgets || { total: 10000, categories: {} };
    var expCats = (SW.constants && SW.constants.EXPENSE_CATEGORIES) || [];
    var catSpendMap = {};
    var catCountMap = {};
    categories.forEach(function (c) {
      catSpendMap[c.id] = Number(c.spent) || 0;
      catCountMap[c.id] = Number(c.count) || 0;
    });

    var totalTarget = Math.max(0, Number(budgets.total) || 0);
    var spent = Math.max(0, Number(summary.expenses) || 0);
    var rem = totalTarget - spent;
    var overallPct = totalTarget > 0 ? Math.round((spent / totalTarget) * 100) : 0;
    var overallFillBg =
      overallPct >= 100
        ? 'linear-gradient(90deg,#f43f5e,#e11d48)'
        : overallPct >= 75
        ? 'linear-gradient(90deg,#f59e0b,#d97706)'
        : 'linear-gradient(90deg,#10b981,#7c3aed)';
    var overallBadge = overallPct >= 100 ? 'badge-critical' : overallPct >= 75 ? 'badge-medium' : 'badge-emerald';
    var overallStatus = overallPct >= 100 ? 'Over Budget' : overallPct >= 75 ? 'High Utilisation' : 'Healthy';

    var allocatedSum = expCats.reduce(function (sum, c) {
      return sum + (Number(budgets.categories && budgets.categories[c.id]) || 0);
    }, 0);

    var html =
      '<div class="card card-glass" style="margin-bottom:20px;">' +
      '  <div class="row-between" style="gap:14px;flex-wrap:wrap;margin-bottom:18px;">' +
      '    <div>' +
      '      <h3 class="card-title">Monthly Budget · <span style="font-family:\'Instrument Serif\',Georgia,serif;font-style:italic;font-weight:400;color:#059669;font-size:1.15em;">' +
      esc(monthLabel) +
      '</span></h3>' +
      '      <p class="card-subtitle">Calibrate limits to power Overspending Detection &amp; Health Score</p>' +
      '    </div>' +
      '    <span class="badge ' +
      overallBadge +
      '" id="budget-overall-badge">' +
      esc(overallStatus) +
      ' (' +
      overallPct +
      '%)</span>' +
      '  </div>' +
      '  <div class="kpi-grid" style="margin-bottom:18px;">' +
      '    <div style="padding:14px 16px;border-radius:18px;background:rgba(255,255,255,0.60);border:1px solid rgba(15,23,42,0.06);">' +
      '      <div class="kpi-label" style="margin-bottom:6px;">Overall Monthly Limit (₹)</div>' +
      '      <input type="number" id="budget-total-input" class="form-control tabular" min="0" step="500" value="' +
      Math.round(totalTarget) +
      '" style="font-size:19px;font-weight:700;padding:8px 12px;" />' +
      '    </div>' +
      '    <div style="padding:14px 16px;border-radius:18px;background:rgba(255,255,255,0.60);border:1px solid rgba(15,23,42,0.06);">' +
      '      <div class="kpi-label">Spent This Month</div>' +
      '      <div class="kpi-value tabular" style="font-size:24px;margin-top:4px;color:#0f172a;">' +
      money(spent) +
      '</div>' +
      '    </div>' +
      '    <div style="padding:14px 16px;border-radius:18px;background:rgba(255,255,255,0.60);border:1px solid rgba(15,23,42,0.06);">' +
      '      <div class="kpi-label">Remaining Budget</div>' +
      '      <div class="kpi-value tabular ' +
      (rem < 0 ? 'text-danger' : 'text-emerald') +
      '" id="budget-overall-rem" style="font-size:24px;margin-top:4px;">' +
      (rem < 0 ? '-' + money(Math.abs(rem)) : money(rem)) +
      '</div>' +
      '    </div>' +
      '    <div style="padding:14px 16px;border-radius:18px;background:rgba(255,255,255,0.60);border:1px solid rgba(15,23,42,0.06);">' +
      '      <div class="kpi-label">Category Sum Allocated</div>' +
      '      <div class="kpi-value tabular" id="budget-allocated-sum" style="font-size:24px;margin-top:4px;color:#6d28d9;">' +
      money(allocatedSum) +
      '</div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="progress-track" style="height:10px;margin-bottom:16px;">' +
      '    <div class="progress-fill" id="budget-overall-fill" style="width:' +
      Math.min(100, Math.max(0, overallPct)) +
      '%;background:' +
      overallFillBg +
      ';"></div>' +
      '  </div>' +
      '  <div class="row" style="gap:10px;flex-wrap:wrap;">' +
      '    <button type="button" class="btn btn-primary btn-sm" id="btn-save-budgets">' +
      SW.ui.icon('check', 14) +
      ' Save All Budgets</button>' +
      (summary.income > 0
        ? '    <button type="button" class="btn btn-secondary btn-sm" id="btn-auto-80">' +
          SW.ui.icon('sparkles', 14) +
          ' Auto-set to 80% of Income (' +
          money(Math.round(summary.income * 0.8)) +
          ')</button>'
        : '') +
      '    <button type="button" class="btn btn-secondary btn-sm" id="btn-distribute-rem">' +
      SW.ui.icon('sliders', 14) +
      ' Distribute Remaining</button>' +
      '    <button type="button" class="btn btn-ghost btn-sm muted" id="btn-reset-budgets">' +
      SW.ui.icon('refresh', 14) +
      ' Reset to Defaults</button>' +
      '  </div>' +
      '</div>' +
      '<div class="bento-split">' +
      '  <section class="card card-glass">' +
      '    <div class="card-header">' +
      '      <div>' +
      '        <h3 class="card-title">Category Limits</h3>' +
      '        <p class="card-subtitle">Edit caps &amp; click Save All Budgets</p>' +
      '      </div>' +
      '    </div>' +
      '    <div id="budget-categories-list">' +
      expCats
        .map(function (c) {
          return SW.ui.renderBudgetRow({
            id: c.id,
            label: c.label,
            color: c.color,
            icon: c.icon || c.id,
            spent: catSpendMap[c.id] || 0,
            budget: Number(budgets.categories && budgets.categories[c.id]) || 0,
            count: catCountMap[c.id] || 0,
            editable: true,
          });
        })
        .join('') +
      '    </div>' +
      '  </section>' +
      '  <section class="card card-glass">' +
      '    <div class="card-header">' +
      '      <div>' +
      '        <h3 class="card-title">Budget vs Actual</h3>' +
      '        <p class="card-subtitle">Emerald (&lt;75%) · Amber (75–99%) · Rose (≥100%)</p>' +
      '      </div>' +
      '    </div>' +
      '    <div class="chart-box-tall" style="height:400px;position:relative;"><canvas id="budgets-vs-actual-chart"></canvas></div>' +
      '  </section>' +
      '</div>';

    container.innerHTML = html;

    SW.charts.renderBudgetVsActualChart('budgets-vs-actual-chart', categories);

    var totalInput = container.querySelector('#budget-total-input');

    function updateLivePreviews() {
      var targetVal = Math.max(0, Number(totalInput.value) || 0);
      var remVal = targetVal - spent;
      var pctVal = targetVal > 0 ? Math.round((spent / targetVal) * 100) : 0;
      var fillBg =
        pctVal >= 100
          ? 'linear-gradient(90deg,#f43f5e,#e11d48)'
          : pctVal >= 75
          ? 'linear-gradient(90deg,#f59e0b,#d97706)'
          : 'linear-gradient(90deg,#10b981,#7c3aed)';

      var overallFill = container.querySelector('#budget-overall-fill');
      var overallRem = container.querySelector('#budget-overall-rem');
      var overallBadgeEl = container.querySelector('#budget-overall-badge');
      if (overallFill) {
        overallFill.style.width = Math.min(100, Math.max(0, pctVal)) + '%';
        overallFill.style.background = fillBg;
      }
      if (overallRem) {
        overallRem.textContent = remVal < 0 ? '-' + money(Math.abs(remVal)) : money(remVal);
        overallRem.className = 'kpi-value tabular ' + (remVal < 0 ? 'text-danger' : 'text-emerald');
      }
      if (overallBadgeEl) {
        overallBadgeEl.textContent =
          (pctVal >= 100 ? 'Over Budget' : pctVal >= 75 ? 'High Utilisation' : 'Healthy') +
          ' (' +
          pctVal +
          '%)';
        overallBadgeEl.className =
          'badge ' + (pctVal >= 100 ? 'badge-critical' : pctVal >= 75 ? 'badge-medium' : 'badge-emerald');
      }

      var sumAllocated = 0;
      container.querySelectorAll('.budget-cat-input').forEach(function (inp) {
        var catId = inp.getAttribute('data-category-id');
        var bVal = Math.max(0, Number(inp.value) || 0);
        sumAllocated += bVal;
        var row = container.querySelector('[data-budget-row="' + catId + '"]');
        if (!row) return;
        var sVal = Number(row.getAttribute('data-budget-spent')) || 0;
        var rPct = bVal > 0 ? (sVal / bVal) * 100 : sVal > 0 ? 100 : 0;
        var fill = row.querySelector('.progress-fill');
        var pctEl = row.querySelector('.budget-row-pct');
        var remEl = row.querySelector('.budget-row-remaining');
        var badgeEl = row.querySelector('.budget-row-badge');
        if (fill) {
          fill.style.width = Math.min(100, Math.max(0, rPct)).toFixed(1) + '%';
          fill.style.background =
            rPct >= 100 || (bVal === 0 && sVal > 0)
              ? 'linear-gradient(90deg,#f43f5e,#e11d48)'
              : rPct >= 75
              ? 'linear-gradient(90deg,#f59e0b,#d97706)'
              : 'linear-gradient(90deg,#10b981,#7c3aed)';
        }
        if (pctEl) {
          pctEl.textContent =
            bVal > 0 ? Math.round(rPct) + '% utilised' : sVal > 0 ? 'No budget allocated' : '0% utilised';
        }
        var diff = bVal - sVal;
        if (remEl) {
          remEl.textContent =
            bVal === 0
              ? sVal > 0
                ? 'Set a limit'
                : '—'
              : diff >= 0
              ? money(diff) + ' left'
              : money(Math.abs(diff)) + ' over';
          remEl.className = 'tabular budget-row-remaining ' + (diff < 0 ? 'text-danger' : 'muted');
        }
        if (badgeEl) {
          badgeEl.textContent =
            bVal === 0
              ? sVal > 0
                ? 'Unbudgeted'
                : 'Not set'
              : rPct >= 100
              ? 'Over by ' + money(sVal - bVal)
              : Math.round(rPct) + '% used';
          badgeEl.className =
            'badge budget-row-badge tabular ' +
            (bVal === 0 && sVal === 0
              ? 'badge-muted'
              : rPct >= 100 || (bVal === 0 && sVal > 0)
              ? 'badge-critical'
              : rPct >= 75
              ? 'badge-medium'
              : 'badge-emerald');
        }
      });
      var sumEl = container.querySelector('#budget-allocated-sum');
      if (sumEl) sumEl.textContent = money(sumAllocated);
    }

    if (totalInput) totalInput.addEventListener('input', updateLivePreviews);
    container.querySelectorAll('.budget-cat-input').forEach(function (inp) {
      inp.addEventListener('input', updateLivePreviews);
    });

    function saveCurrentInputs() {
      var nextTotal = Math.max(0, Math.round(Number(totalInput.value) || 0));
      var nextCats = {};
      container.querySelectorAll('.budget-cat-input').forEach(function (inp) {
        var cid = inp.getAttribute('data-category-id');
        nextCats[cid] = Math.max(0, Math.round(Number(inp.value) || 0));
      });
      var currentState =
        (SW.app && SW.app.getState ? SW.app.getState() : null) ||
        (ctx && ctx.state) ||
        SW.storage.load();
      var updated = SW.storage.updateBudgets(currentState, {
        total: nextTotal,
        categories: nextCats,
      });
      if (SW.storage.save) SW.storage.save(updated);
      if (ctx) ctx.state = updated;
      SW.ui.toast('Budgets saved successfully', 'success');
      notifyRefresh(ctx);
    }

    var saveBtn = container.querySelector('#btn-save-budgets');
    if (saveBtn) saveBtn.addEventListener('click', saveCurrentInputs);

    var auto80Btn = container.querySelector('#btn-auto-80');
    if (auto80Btn) {
      auto80Btn.addEventListener('click', function () {
        var target = Math.max(1000, Math.round((summary.income * 0.8) / 100) * 100);
        totalInput.value = target;
        updateLivePreviews();
        SW.ui.toast('Target set to 80% of income (' + money(target) + '). Click Save to apply.', 'info');
      });
    }

    var distBtn = container.querySelector('#btn-distribute-rem');
    if (distBtn) {
      distBtn.addEventListener('click', function () {
        var target = Math.max(0, Number(totalInput.value) || 0);
        var inputs = Array.prototype.slice.call(container.querySelectorAll('.budget-cat-input'));
        var currentSum = inputs.reduce(function (s, el) {
          return s + (Number(el.value) || 0);
        }, 0);
        var diff = target - currentSum;
        if (Math.abs(diff) < 50) {
          SW.ui.toast('Category budgets already match the overall target.', 'info');
          return;
        }
        var share = Math.round(diff / inputs.length);
        inputs.forEach(function (el) {
          el.value = Math.max(0, Math.round((Number(el.value) || 0) + share));
        });
        updateLivePreviews();
        SW.ui.toast('Adjusted categories to align with ' + money(target) + '. Click Save to persist.', 'info');
      });
    }

    var resetBtn = container.querySelector('#btn-reset-budgets');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        SW.ui
          .confirmDialog({
            title: 'Reset Budgets to Defaults',
            message: 'Reset overall and category budgets back to the recommended starter amounts?',
            confirmLabel: 'Reset',
            danger: false,
          })
          .then(function (ok) {
            if (!ok) return;
            var def = (SW.constants && SW.constants.DEFAULT_BUDGETS) || { total: 10000, categories: {} };
            totalInput.value = def.total || 10000;
            container.querySelectorAll('.budget-cat-input').forEach(function (inp) {
              var cid = inp.getAttribute('data-category-id');
              inp.value = (def.categories && def.categories[cid]) || 0;
            });
            saveCurrentInputs();
          });
      });
    }
  }

  SW.viewsCore = {
    renderDashboard: renderDashboard,
    renderTransactions: renderTransactions,
    renderBudgets: renderBudgets,
    openTransactionModal: openTransactionModal,
  };
})(window);
