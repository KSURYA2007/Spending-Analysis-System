(function () {
  'use strict';

  window.SW = window.SW || {};

  var viewState = {
    riskFilter: 'all',
    heatMode: 'month',
    selectedHeatDate: null,
    simScenario: null,
    simMonthKey: null
  };

  var PRD_DETECTORS = [
    { key: 'overspending', label: 'Overspending', match: ['overspend', 'budget'] },
    { key: 'unusual', label: 'Unusual Expense', match: ['unusual', 'spike', 'surge'] },
    { key: 'pattern', label: 'Spending Pattern', match: ['pattern', 'frequent', 'concentration', 'category_share'] },
    { key: 'exhaustion', label: 'Balance Exhaustion', match: ['exhaust', 'runway', 'depletion'] },
    { key: 'impulse', label: 'Impulse Purchase', match: ['impulse', 'large_purchase', 'big_purchase'] },
    { key: 'subscription', label: 'Subscription Leak', match: ['subscrip', 'recurring', 'leak'] }
  ];

  var SIM_CATEGORIES = ['food', 'shopping', 'entertainment', 'travel'];

  var SEVERITY_RANK = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
    info: 4
  };

  function utils() { return window.SW.utils || {}; }
  function ui() { return window.SW.ui || {}; }
  function charts() { return window.SW.charts || {}; }
  function constants() { return window.SW.constants || {}; }
  function analytics() { return window.SW.analytics || {}; }

  function esc(val) {
    if (utils().escapeHtml) return utils().escapeHtml(String(val == null ? '' : val));
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(amount, currency, showSign) {
    var n = Number(amount);
    if (!Number.isFinite(n)) n = 0;
    if (utils().formatCurrency) return utils().formatCurrency(n, currency || 'INR', !!showSign);
    var sign = n < 0 ? '-' : (showSign && n > 0 ? '+' : '');
    return sign + '₹' + Math.round(Math.abs(n)).toLocaleString('en-IN');
  }

  function fmtCompact(amount) {
    var n = Number(amount);
    if (!Number.isFinite(n)) n = 0;
    if (utils().formatCompact) return utils().formatCompact(n);
    var abs = Math.abs(n);
    var sign = n < 0 ? '-' : '';
    if (abs >= 100000) return sign + '₹' + (abs / 100000).toFixed(1) + 'L';
    if (abs >= 1000) return sign + '₹' + (abs / 1000).toFixed(abs >= 10000 ? 0 : 1) + 'k';
    return sign + '₹' + Math.round(abs);
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    if (utils().formatDate) return utils().formatDate(iso);
    return String(iso);
  }

  function fmtShortDate(iso) {
    if (!iso) return '—';
    if (utils().formatShortDate) return utils().formatShortDate(iso);
    return String(iso);
  }

  function icon(name, size) {
    if (ui().icon) return ui().icon(name, size || 16);
    return '';
  }

  function estimateBadge(label) {
    if (ui().estimateBadge) return ui().estimateBadge(label || 'Estimate');
    return '<span class="badge badge-estimate">' + esc(label || 'Estimate') + '</span>';
  }

  function catMeta(catId) {
    var map = constants().CATEGORY_MAP || {};
    return map[catId] || { id: catId || 'other', label: catId || 'Other', color: '#8b5cf6', icon: 'tag' };
  }

  function severityBadgeClass(sev) {
    if (sev === 'critical') return 'badge-critical';
    if (sev === 'high') return 'badge-high';
    if (sev === 'medium') return 'badge-medium';
    if (sev === 'low') return 'badge-low';
    return 'badge-muted';
  }

  function severityLabel(sev) {
    var levels = constants().RISK_LEVELS || {};
    if (levels[sev] && levels[sev].label) return levels[sev].label;
    if (!sev) return 'Info';
    return sev.charAt(0).toUpperCase() + sev.slice(1);
  }

  function factorGradient(ratio) {
    if (ratio >= 0.75) return 'linear-gradient(90deg, #059669 0%, #10b981 58%, #8b5cf6 100%)';
    if (ratio >= 0.5) return 'linear-gradient(90deg, #d97706 0%, #f59e0b 65%, #a78bfa 100%)';
    return 'linear-gradient(90deg, #be123c 0%, #f43f5e 65%, #fb7185 100%)';
  }

  function renderGauge(healthScore, size) {
    if (ui().renderHealthGauge) return ui().renderHealthGauge(healthScore, size || 168);
    var score = healthScore && Number.isFinite(healthScore.score) ? Math.round(healthScore.score) : 0;
    return (
      '<div class="score-gauge" style="width:' + size + 'px;height:' + size + 'px;display:flex;align-items:center;justify-content:center;border-radius:999px;border:6px solid #10b981;background:rgba(255,255,255,0.75);">' +
      '<div style="text-align:center;"><div class="score-number" style="font-size:2.2rem;font-weight:700;color:#0f172a;">' + score + '</div>' +
      '<div class="muted" style="font-size:0.74rem;">/ 100</div></div></div>'
    );
  }

  function updateSliderFill(el) {
    if (!el) return;
    var min = Number(el.min);
    var max = Number(el.max);
    var val = Number(el.value);
    if (!Number.isFinite(min)) min = 0;
    if (!Number.isFinite(max) || max <= min) max = min + 100;
    if (!Number.isFinite(val)) val = min;
    var pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
    el.style.setProperty('--fill', pct.toFixed(1) + '%');
  }

  function matchDetector(alert) {
    var hay = (String(alert.ruleId || '') + ' ' + String(alert.ruleLabel || '') + ' ' + String(alert.id || '') + ' ' + String(alert.title || '')).toLowerCase();
    for (var i = 0; i < PRD_DETECTORS.length; i++) {
      var det = PRD_DETECTORS[i];
      for (var j = 0; j < det.match.length; j++) {
        if (hay.indexOf(det.match[j]) !== -1) return det.key;
      }
    }
    return null;
  }

  function safeArray(v) {
    return Array.isArray(v) ? v : [];
  }

  function safeNum(v, fallback) {
    var n = Number(v);
    return Number.isFinite(n) ? n : (fallback || 0);
  }

  function isActionableAlert(a) {
    return a && a.id && a.severity !== 'info' && a.ruleId !== 'info';
  }

  function getDismissedSet(state) {
    var set = {};
    var arr = state && Array.isArray(state.dismissedAlertIds) ? state.dismissedAlertIds : [];
    for (var i = 0; i < arr.length; i++) set[arr[i]] = true;
    return set;
  }

  function formatDaysLeft(days) {
    if (days === null || days === undefined || !Number.isFinite(Number(days))) return 'Month Safe';
    var d = Math.max(0, Math.round(Number(days)));
    if (d === 0) return 'Exhausted';
    return d + (d === 1 ? ' day' : ' days');
  }

  function buildEmptyBanner(ctx, title, description) {
    if (ui().renderEmptyState) {
      return ui().renderEmptyState({
        icon: 'sparkles',
        title: title,
        description: description,
        primaryLabel: 'Try Demo Mode',
        primaryAction: 'load-demo',
        secondaryLabel: 'Add First Transaction',
        secondaryAction: 'add-tx'
      });
    }
    return (
      '<div class="card card-glass empty-state">' +
      '<h3>' + esc(title) + '</h3>' +
      '<p class="muted">' + esc(description) + '</p>' +
      '<div class="row" style="justify-content:center;gap:12px;margin-top:16px;">' +
      '<button type="button" class="btn btn-primary" data-action="load-demo">Try Demo Mode</button>' +
      '<button type="button" class="btn btn-secondary" data-action="add-tx">Add First Transaction</button>' +
      '</div></div>'
    );
  }

  function bindEmptyActions(container, ctx) {
    var demoBtn = container.querySelector('[data-action="load-demo"]');
    if (demoBtn) {
      demoBtn.addEventListener('click', function () {
        if (ctx.loadDemo) ctx.loadDemo();
      });
    }
    var addBtn = container.querySelector('[data-action="add-tx"]');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        if (ctx.openTxModal) ctx.openTxModal(null, null);
      });
    }
  }

  /* =========================================================================
   * 1. RISK CENTER VIEW (Risk Pulse Observatory + Sculptural Health + Alerts)
   * ========================================================================= */
  function renderRiskCardMarkup(alert, isDismissed) {
    var sev = alert.severity || 'info';
    var cat = alert.category ? catMeta(alert.category) : null;
    var evidence = safeArray(alert.evidence);

    var evidenceHtml = '';
    if (evidence.length > 0) {
      evidenceHtml = '<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:12px;">' +
        evidence.map(function (ev) {
          return '<span class="badge badge-muted mono" style="font-size:0.74rem;padding:4px 10px;">' +
            '<span class="muted" style="margin-right:4px;">' + esc(ev.label) + ':</span>' +
            '<span style="color:var(--text-primary,#0f172a);font-weight:600;">' + esc(ev.value) + '</span>' +
            '</span>';
        }).join('') +
        '</div>';
    }

    var actionsHtml =
      '<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:14px;">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-alert-action="view-tx" data-category="' + esc(alert.category || '') + '" data-alert-id="' + esc(alert.id) + '">' +
        icon('eye', 14) + ' View Transactions</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-alert-action="adjust-budget">' +
        icon('sliders', 14) + ' Adjust Budget</button>' +
      (isDismissed
        ? '<button type="button" class="btn btn-ghost btn-sm" data-alert-action="restore" data-alert-id="' + esc(alert.id) + '">' +
          icon('refresh', 14) + ' Restore Alert</button>'
        : '<button type="button" class="btn btn-ghost btn-sm" data-alert-action="dismiss" data-alert-id="' + esc(alert.id) + '">' +
          icon('x', 14) + ' Dismiss</button>') +
      '</div>';

    var reasonAccent = sev === 'critical'
      ? '#e11d48'
      : sev === 'high'
      ? '#d97706'
      : sev === 'medium'
      ? '#7c3aed'
      : '#059669';

    return (
      '<article class="risk-card risk-' + esc(sev) + '" data-risk-id="' + esc(alert.id) + '">' +
      '  <div class="row-between" style="flex-wrap:wrap;gap:8px;align-items:flex-start;">' +
      '    <div class="row" style="flex-wrap:wrap;gap:8px;align-items:center;">' +
      '      <span class="badge ' + severityBadgeClass(sev) + '">' + esc(severityLabel(sev)) + '</span>' +
      '      <span class="badge badge-muted">' + esc(alert.ruleLabel || 'Risk Rule') + '</span>' +
      (cat ? '<span class="badge badge-muted">' + esc(cat.label) + '</span>' : '') +
      (alert.isEstimate ? estimateBadge('Estimate') : '') +
      (isDismissed ? '<span class="badge badge-muted">Dismissed</span>' : '') +
      '    </div>' +
      '  </div>' +
      '  <h3 style="margin:12px 0 6px;font-size:1.08rem;color:var(--text-primary,#0f172a);letter-spacing:-0.01em;">' + esc(alert.title || 'Financial Risk Alert') + '</h3>' +
      (alert.description ? '<p class="muted" style="margin:0 0 12px;font-size:0.9rem;line-height:1.5;">' + esc(alert.description) + '</p>' : '') +
      (alert.reason
        ? '<div style="background:rgba(15,23,42,0.025);border:1px solid var(--border-subtle,rgba(15,23,42,0.07));border-left:3px solid ' + reasonAccent + ';border-radius:12px;padding:10px 14px;font-size:0.86rem;color:var(--text-secondary,#334155);">' +
          '<strong style="display:block;margin-bottom:3px;font-size:0.71rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted,#64748b);">Why this triggered</strong>' +
          '<span>' + esc(alert.reason) + '</span>' +
          '</div>'
        : '') +
      evidenceHtml +
      (alert.suggestion
        ? '<div style="margin-top:12px;font-size:0.86rem;line-height:1.45;">' +
          '<strong style="color:var(--emerald-700,#047857);margin-right:6px;">Suggestion:</strong>' +
          '<span style="color:var(--text-secondary,#334155);">' + esc(alert.suggestion) + '</span>' +
          '</div>'
        : '') +
      actionsHtml +
      '</article>'
    );
  }

  function renderRiskCenter(container, ctx) {
    var state = ctx.state;
    var risk = ctx.risk || { alerts: [], healthScore: { score: 0, grade: '—', label: 'No Data', factors: [], isEmpty: true, hasData: false }, summary: {} };
    var allAlerts = safeArray(risk.alerts).filter(isActionableAlert);
    var dismissedSet = getDismissedSet(state);

    var activeAlerts = allAlerts.filter(function (a) { return !dismissedSet[a.id]; });
    var dismissedAlerts = allAlerts.filter(function (a) { return !!dismissedSet[a.id]; });

    activeAlerts.sort(function (a, b) {
      var ra = SEVERITY_RANK[a.severity] != null ? SEVERITY_RANK[a.severity] : 9;
      var rb = SEVERITY_RANK[b.severity] != null ? SEVERITY_RANK[b.severity] : 9;
      return ra - rb;
    });

    var counts = { all: activeAlerts.length, critical: 0, high: 0, medium: 0, low: 0, dismissed: dismissedAlerts.length };
    activeAlerts.forEach(function (a) {
      if (counts[a.severity] !== undefined) counts[a.severity]++;
    });

    var hs = risk.healthScore || { score: 0, grade: '—', label: 'No Data', factors: [], isEmpty: true, hasData: false };
    var factors = safeArray(hs.factors);
    var hasTx = (ctx.summary && ctx.summary.txCount != null)
      ? safeNum(ctx.summary.txCount, 0) > 0
      : safeArray(ctx.state.transactions).length > 0;

    var detectorStatus = PRD_DETECTORS.map(function (det) {
      var matched = activeAlerts.filter(function (a) { return matchDetector(a) === det.key; });
      var worst = null;
      matched.forEach(function (m) {
        var r = SEVERITY_RANK[m.severity] != null ? SEVERITY_RANK[m.severity] : 9;
        var wr = worst ? (SEVERITY_RANK[worst] != null ? SEVERITY_RANK[worst] : 9) : 99;
        if (r < wr) worst = m.severity;
      });
      return { key: det.key, label: det.label, count: matched.length, worst: worst };
    });

    var activeFilter = ctx.riskFilter || viewState.riskFilter || 'all';
    if (activeFilter === 'dismissed' && dismissedAlerts.length === 0) activeFilter = 'all';

    var filteredAlerts;
    var showingDismissed = false;
    if (activeFilter === 'dismissed') {
      filteredAlerts = dismissedAlerts;
      showingDismissed = true;
    } else if (activeFilter === 'all') {
      filteredAlerts = activeAlerts;
    } else {
      filteredAlerts = activeAlerts.filter(function (a) { return a.severity === activeFilter; });
    }

    var factorsHtml = factors.length > 0
      ? factors.map(function (f) {
          var max = Math.max(1, safeNum(f.maxScore || f.weight, 100));
          var val = Math.max(0, Math.min(max, safeNum(f.score, 0)));
          var pct = Math.round((val / max) * 100);
          return (
            '<div class="factor-row">' +
            '  <div class="row-between" style="font-size:0.84rem;margin-bottom:6px;gap:8px;">' +
            '    <span style="color:var(--text-primary,#0f172a);font-weight:600;">' + esc(f.label) + '</span>' +
            '    <span class="mono" style="font-size:0.78rem;color:var(--text-secondary,#334155);">' + esc(Math.round(val)) + '/' + esc(Math.round(max)) +
            (f.valueText ? ' <span class="muted">· ' + esc(f.valueText) + '</span>' : '') + '</span>' +
            '  </div>' +
            '  <div class="progress-track" style="height:6px;">' +
            '    <div class="progress-fill" style="width:' + pct + '%;background:' + factorGradient(val / max) + ';"></div>' +
            '  </div>' +
            (f.detail ? '<div class="muted" style="font-size:0.75rem;margin-top:4px;">' + esc(f.detail) + '</div>' : '') +
            '</div>'
          );
        }).join('')
      : '<p class="muted" style="font-size:0.88rem;margin:0;">Add transactions or load Demo Mode to compute the 5-factor Financial Health Score.</p>';

    var scoreVal = hs && hs.score != null && Number.isFinite(Number(hs.score)) ? Math.round(Number(hs.score)) : null;
    var scoreExplanation = !hasTx
      ? 'No transactions recorded for this month yet. Add entries or load Demo Mode to awaken all 6 risk detectors.'
      : (scoreVal >= 80
        ? 'Your balance, savings rate, and spending rhythm look calm and resilient this month.'
        : scoreVal >= 60
        ? 'Steady footing with a few subtle signals to watch. Trimming flagged categories will lift your score.'
        : scoreVal >= 40
        ? 'Elevated spending pressure detected. Reviewing high-priority nodes below helps protect your runway.'
        : 'Significant financial strain detected. Cutting non-essential spend now can prevent a shortfall.');

    var pulseHtml = ui().renderRiskPulse
      ? ui().renderRiskPulse(risk, { compact: false, idPrefix: 'rc-pulse' })
      : (
        '<div class="card card-glass risk-pulse-card">' +
        '  <div class="card-header"><div><h3 class="card-title">Risk Pulse Observatory</h3>' +
        '  <p class="card-subtitle">' + activeAlerts.length + ' active alerts monitored locally</p></div></div>' +
        '  <div class="row" style="flex-wrap:wrap;gap:8px;">' +
        '    <span class="badge badge-critical">Critical: ' + counts.critical + '</span>' +
        '    <span class="badge badge-high">High: ' + counts.high + '</span>' +
        '    <span class="badge badge-medium">Medium: ' + counts.medium + '</span>' +
        '    <span class="badge badge-low">Low: ' + counts.low + '</span>' +
        '  </div>' +
        '</div>'
      );

    var detectorStripHtml = detectorStatus.map(function (d) {
      var isFlagged = d.count > 0;
      var badgeCls = isFlagged ? severityBadgeClass(d.worst) : (hasTx ? 'badge-emerald' : 'badge-muted');
      var statusText = isFlagged ? ('Flagged (' + d.count + ')') : (hasTx ? 'Clear' : 'Pending');
      return (
        '<div class="card" style="padding:12px 15px;display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0;">' +
        '  <span style="font-size:0.84rem;font-weight:500;color:var(--text-primary,#0f172a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(d.label) + '</span>' +
        '  <span class="badge ' + badgeCls + '" style="flex-shrink:0;">' + esc(statusText) + '</span>' +
        '</div>'
      );
    }).join('');

    var chips = [
      { id: 'all', label: 'All Active', count: counts.all },
      { id: 'critical', label: 'Critical', count: counts.critical },
      { id: 'high', label: 'High', count: counts.high },
      { id: 'medium', label: 'Medium', count: counts.medium },
      { id: 'low', label: 'Low', count: counts.low },
      { id: 'dismissed', label: 'Dismissed', count: counts.dismissed }
    ];

    var chipsHtml = chips.map(function (c) {
      return '<button type="button" class="chip' + (activeFilter === c.id ? ' active' : '') + '" data-risk-filter="' + esc(c.id) + '">' +
        esc(c.label) + ' <span class="mono" style="opacity:0.78;">(' + c.count + ')</span></button>';
    }).join('');

    var alertsListHtml = '';
    if (!hasTx) {
      alertsListHtml = buildEmptyBanner(
        ctx,
        'Smart Risk Observatory Ready',
        'SpendWise evaluates all 6 financial risk detectors locally once you record transactions or enable Demo Mode.'
      );
    } else if (filteredAlerts.length === 0) {
      alertsListHtml =
        '<div class="card card-glass empty-state">' +
        '  <div style="color:var(--emerald-600,#059669);margin-bottom:8px;">' + icon('shield', 28) + '</div>' +
        '  <h3>' + (showingDismissed ? 'No Dismissed Alerts' : 'No Matching Alerts') + '</h3>' +
        '  <p class="muted">' +
        (activeFilter === 'all'
          ? 'All monitored financial rules are clear for this month.'
          : 'No alerts match the "' + esc(activeFilter) + '" filter.') +
        '</p></div>';
    } else {
      alertsListHtml = '<div class="stack" style="gap:14px;">' +
        filteredAlerts.map(function (a) { return renderRiskCardMarkup(a, showingDismissed); }).join('') +
        '</div>';
    }

    container.innerHTML =
      '<div class="stack" style="gap:20px;">' +
      '  <div class="bento-pair">' +
      '    <div>' + pulseHtml + '</div>' +
      '    <div class="card card-glass health-sculpture" style="display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:14px;padding:28px 24px;">' +
      '      <div class="row" style="gap:8px;flex-wrap:wrap;justify-content:center;">' +
      '        <span class="badge badge-emerald">Health Sculpture</span>' +
      (hs.grade ? '<span class="score-grade-pill badge badge-muted">Grade ' + esc(hs.grade) + '</span>' : '') +
      estimateBadge('Local Estimate') +
      '      </div>' +
      renderGauge(hs, 174) +
      '      <div>' +
      '        <h2 style="margin:0 0 6px;font-size:1.3rem;color:var(--text-primary,#0f172a);">' + esc(hs.label || 'Score Overview') + '</h2>' +
      '        <p class="muted" style="margin:0 auto;font-size:0.87rem;max-width:340px;line-height:1.5;">' + esc(scoreExplanation) + '</p>' +
      '      </div>' +
      '      <div class="row" style="flex-wrap:wrap;gap:6px;justify-content:center;">' +
      '        <span class="badge badge-critical">Critical ' + counts.critical + '</span>' +
      '        <span class="badge badge-high">High ' + counts.high + '</span>' +
      '        <span class="badge badge-medium">Medium ' + counts.medium + '</span>' +
      '        <span class="badge badge-low">Low ' + counts.low + '</span>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +

      '  <div class="card sim-banner" style="padding:12px 18px;border-color:rgba(124,58,237,0.16);background:rgba(237,233,254,0.48);">' +
      '    <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap;font-size:0.85rem;color:var(--text-secondary,#334155);">' +
      estimateBadge('Estimate') +
      '      <span>All risk alerts, health scores, and balance forecasts are deterministic rule-based <strong>Estimates</strong> computed locally in your browser — private, instant, zero backend.</span>' +
      '    </div>' +
      '  </div>' +

      '  <div class="bento-split">' +
      '    <div class="card card-glass">' +
      '      <div class="card-header">' +
      '        <div><h3 class="card-title">5-Factor Breakdown</h3>' +
      '        <p class="card-subtitle">Budget, savings, consistency, anomalies & balance</p></div>' +
      '      </div>' +
      '      <div class="stack" style="gap:14px;">' + factorsHtml + '</div>' +
      '    </div>' +
      '    <div class="card card-glass">' +
      '      <div class="card-header">' +
      '        <div><h3 class="card-title">Score Balance Chart</h3>' +
      '        <p class="card-subtitle">Weighted pillar performance out of 100</p></div>' +
      '      </div>' +
      '      <div class="chart-box">' +
      (factors.length > 0
        ? '<canvas id="chart-risk-factors"></canvas>'
        : '<div class="empty-state" style="padding:40px 16px;"><p class="muted">No factor data available yet.</p></div>') +
      '      </div>' +
      '    </div>' +
      '  </div>' +

      '  <div>' +
      '    <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px;">' +
      '      <h3 style="margin:0;font-size:1rem;color:var(--text-primary,#0f172a);">6 PRD Risk Detectors</h3>' +
      '      <span class="muted" style="font-size:0.82rem;">' + esc(utils().formatMonthLabel ? utils().formatMonthLabel(ctx.monthKey) : ctx.monthKey) + '</span>' +
      '    </div>' +
      '    <div class="detector-strip grid-3" style="gap:10px;">' + detectorStripHtml + '</div>' +
      '  </div>' +

      '  <div class="card card-glass">' +
      '    <div class="row-between" style="flex-wrap:wrap;gap:12px;margin-bottom:16px;">' +
      '      <div class="filter-bar" style="gap:8px;flex-wrap:wrap;">' + chipsHtml + '</div>' +
      (counts.dismissed > 0
        ? '<button type="button" class="btn btn-secondary btn-sm" id="btn-restore-dismissed">' +
          icon('refresh', 14) + ' Restore Dismissed (' + counts.dismissed + ')</button>'
        : '') +
      '    </div>' +
      alertsListHtml +
      '  </div>' +
      '</div>';

    // Bind interactive Risk Pulse nodes if provided by SW.ui
    if (ui().bindRiskPulse) {
      ui().bindRiskPulse(container, activeAlerts, {
        onSelectAlert: function (alert) {
          if (!alert || !alert.id) return;
          var card = container.querySelector('[data-risk-id="' + String(alert.id).replace(/"/g, '') + '"]');
          if (card && card.scrollIntoView) {
            card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        },
        onViewTx: function (alert, meta) {
          if (!ctx.navigate) return;
          var cat = (meta && meta.category) || (alert && alert.category) || '';
          var txIds = (!cat && meta && Array.isArray(meta.txIds) && meta.txIds.length > 0)
            ? meta.txIds.slice()
            : (!cat && alert && Array.isArray(alert.txIds) && alert.txIds.length > 0 ? alert.txIds.slice() : null);
          ctx.navigate('transactions', {
            txFilters: { category: cat || 'all', type: cat ? 'expense' : 'all', txIds: txIds, highlightCategory: cat || null }
          });
        },
        onDismiss: function (alertId) {
          if (alertId && ctx.dismissAlert) ctx.dismissAlert(alertId);
        },
        onNavigate: function (view) {
          if (view && ctx.navigate) ctx.navigate(view);
        }
      });
    }

    if (factors.length > 0 && charts().renderFactorScoresChart) {
      charts().renderFactorScoresChart('chart-risk-factors', factors);
    }

    container.querySelectorAll('[data-risk-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-risk-filter');
        viewState.riskFilter = next;
        if (ctx.setRiskFilter) ctx.setRiskFilter(next);
        renderRiskCenter(container, Object.assign({}, ctx, { riskFilter: next }));
      });
    });

    var restoreAllBtn = container.querySelector('#btn-restore-dismissed');
    if (restoreAllBtn) {
      restoreAllBtn.addEventListener('click', function () {
        if (ctx.restoreAlerts) {
          ctx.restoreAlerts();
        } else if (window.SW.storage && window.SW.storage.restoreAlerts) {
          var nextState = window.SW.storage.restoreAlerts(ctx.state);
          if (ctx.refresh) ctx.refresh(nextState);
        }
        viewState.riskFilter = 'all';
      });
    }

    container._swRiskCtx = ctx;
    if (!container.dataset.swRiskBound) {
      container.dataset.swRiskBound = '1';
      container.addEventListener('click', function (ev) {
        var activeCtx = container._swRiskCtx;
        if (!activeCtx) return;
        var target = ev.target.closest('[data-alert-action]');
        if (!target) return;
        var action = target.getAttribute('data-alert-action');
        var alertId = target.getAttribute('data-alert-id');
        var category = target.getAttribute('data-category');

        if (action === 'view-tx') {
          if (activeCtx.navigate) {
            var matchedAlert = safeArray(activeCtx.risk && activeCtx.risk.alerts).find(function (a) { return a.id === alertId; });
            var txIds = (!category && matchedAlert && Array.isArray(matchedAlert.txIds) && matchedAlert.txIds.length > 0)
              ? matchedAlert.txIds.slice()
              : null;
            activeCtx.navigate('transactions', {
              txFilters: {
                category: category || 'all',
                type: category ? 'expense' : 'all',
                txIds: txIds,
                highlightCategory: category || null
              }
            });
          }
        } else if (action === 'adjust-budget') {
          if (activeCtx.navigate) activeCtx.navigate('budgets');
        } else if (action === 'dismiss' && alertId) {
          if (activeCtx.dismissAlert) {
            activeCtx.dismissAlert(alertId);
          } else if (window.SW.storage && window.SW.storage.dismissAlert) {
            var updated = window.SW.storage.dismissAlert(activeCtx.state, alertId);
            if (activeCtx.refresh) activeCtx.refresh(updated);
          }
        } else if (action === 'restore' && alertId) {
          if (activeCtx.undismissAlert) {
            activeCtx.undismissAlert(alertId);
          } else if (window.SW.storage) {
            var ids = safeArray(activeCtx.state.dismissedAlertIds).filter(function (x) { return x !== alertId; });
            var nextSt = Object.assign({}, activeCtx.state, { dismissedAlertIds: ids });
            window.SW.storage.save(nextSt);
            if (activeCtx.refresh) activeCtx.refresh(nextSt);
          }
        }
      });
    }

    bindEmptyActions(container, ctx);
  }

  /* =========================================================================
   * 2. WHAT-IF SIMULATOR VIEW (Interactive Liquid Projection Studio)
   * ========================================================================= */
  function defaultSimScenario() {
    return {
      oneTimePurchase: 0,
      incomeDelta: 0,
      categoryPct: {
        food: 0,
        shopping: 0,
        entertainment: 0,
        travel: 0
      },
      customMonthlyBudget: null,
      cancelSubscriptionKeys: []
    };
  }

  function renderSimulator(container, ctx) {
    var state = ctx.state;
    var currency = state.currency || 'INR';
    var summary = ctx.summary || {};
    var monthKey = ctx.monthKey;
    var categories = safeArray(ctx.categories);
    var recurring = analytics().getRecurringExpenses
      ? safeArray(analytics().getRecurringExpenses(state.transactions, monthKey))
      : [];

    if (!viewState.simScenario || viewState.simMonthKey !== monthKey) {
      viewState.simScenario = defaultSimScenario();
      viewState.simMonthKey = monthKey;
    }
    var scenario = viewState.simScenario;

    var catSpendMap = {};
    categories.forEach(function (c) {
      catSpendMap[c.id] = safeNum(c.spent, 0);
    });

    var impulseMax = Math.max(10000, Math.ceil(Math.max(0, safeNum(summary.balance, 0)) * 1.5 / 500) * 500);
    var baseBudget = Math.max(0, safeNum(summary.budgetTotal, 10000));
    var budgetMin = Math.max(1000, Math.round(Math.max(1000, baseBudget * 0.4) / 500) * 500);
    var budgetMax = Math.max(25000, Math.round(Math.max(baseBudget, safeNum(summary.income, 10000)) * 2 / 500) * 500);
    var currentBudgetSliderVal = scenario.customMonthlyBudget != null ? scenario.customMonthlyBudget : (baseBudget || 10000);

    var catSlidersHtml = SIM_CATEGORIES.map(function (catId) {
      var meta = catMeta(catId);
      var baseSpend = safeNum(catSpendMap[catId], 0);
      var pct = safeNum(scenario.categoryPct[catId], 0);
      var deltaAmt = Math.round(baseSpend * (pct / 100));
      var initFill = Math.max(0, Math.min(100, ((pct + 100) / 200) * 100)).toFixed(1) + '%';
      return (
        '<div class="form-group" style="gap:6px;">' +
        '  <div class="row-between" style="font-size:0.84rem;gap:8px;">' +
        '    <label for="sim-cat-' + catId + '" class="row" style="gap:7px;font-weight:600;color:var(--text-primary,#0f172a);">' +
        '      <span style="width:9px;height:9px;border-radius:999px;background:' + esc(meta.color) + ';display:inline-block;flex-shrink:0;"></span>' +
        esc(meta.label) +
        '      <span class="muted mono" style="font-size:0.75rem;font-weight:500;">(' + esc(fmtMoney(baseSpend, currency)) + ')</span>' +
        '    </label>' +
        '    <span id="sim-val-cat-' + catId + '" class="mono" style="font-size:0.78rem;font-weight:600;color:var(--text-secondary,#334155);">' +
        (pct > 0 ? '+' : '') + pct + '% (' + esc(fmtMoney(deltaAmt, currency, true)) + ')' +
        '    </span>' +
        '  </div>' +
        '  <input id="sim-cat-' + catId + '" type="range" class="sim-slider" data-sim-cat="' + catId + '" min="-100" max="100" step="5" value="' + pct + '" style="--fill:' + initFill + ';">' +
        '</div>'
      );
    }).join('');

    var subsHtml = '';
    if (recurring.length > 0) {
      subsHtml = recurring.map(function (sub) {
        var key = sub.key || sub.title;
        var checked = scenario.cancelSubscriptionKeys.indexOf(key) !== -1;
        var meta = catMeta(sub.category);
        var estAmt = safeNum(sub.estimatedMonthly != null ? sub.estimatedMonthly : sub.avgAmount, 0);
        return (
          '<label class="row-between" style="padding:10px 12px;border-radius:14px;border:1px solid var(--border-subtle,rgba(15,23,42,0.07));background:rgba(255,255,255,0.68);cursor:pointer;gap:10px;">' +
          '  <span class="row" style="gap:9px;min-width:0;">' +
          '    <input type="checkbox" data-sim-sub="' + esc(key) + '"' + (checked ? ' checked' : '') + ' style="accent-color:#059669;width:16px;height:16px;flex-shrink:0;">' +
          '    <span style="min-width:0;">' +
          '      <span style="display:block;font-size:0.85rem;font-weight:600;color:var(--text-primary,#0f172a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(sub.title) + '</span>' +
          '      <span class="muted" style="font-size:0.74rem;">' + esc(meta.label) + (sub.flaggedRecurring ? ' · Subscription' : ' · Repeating') + '</span>' +
          '    </span>' +
          '  </span>' +
          '  <span class="mono" style="font-size:0.8rem;font-weight:600;color:var(--emerald-700,#047857);flex-shrink:0;">Save ' + esc(fmtMoney(estAmt, currency)) + '/mo</span>' +
          '</label>'
        );
      }).join('');
    } else {
      subsHtml = '<div class="muted" style="font-size:0.84rem;padding:8px 0;">No recurring expenses detected yet. Load Demo Mode to test cancelling subscriptions.</div>';
    }

    var initImpFill = Math.max(0, Math.min(100, (scenario.oneTimePurchase / impulseMax) * 100)).toFixed(1) + '%';
    var initIncFill = Math.max(0, Math.min(100, ((scenario.incomeDelta + 10000) / 30000) * 100)).toFixed(1) + '%';
    var initBgtFill = Math.max(0, Math.min(100, ((currentBudgetSliderVal - budgetMin) / Math.max(1, budgetMax - budgetMin)) * 100)).toFixed(1) + '%';

    container.innerHTML =
      '<div class="stack" style="gap:18px;">' +
      '  <div class="card card-glass sim-banner" style="padding:14px 20px;">' +
      '    <div class="row-between" style="flex-wrap:wrap;gap:12px;">' +
      '      <div class="row" style="gap:10px;align-items:center;font-size:0.86rem;color:var(--text-secondary,#334155);flex-wrap:wrap;">' +
      estimateBadge('Simulation Estimate') +
      '        <span>Drag any tactile control below to preview future cashflow <strong>instantly</strong> — your saved LocalStorage data is never modified.</span>' +
      '      </div>' +
      '      <button type="button" class="btn btn-secondary btn-sm" id="sim-reset-top">' + icon('refresh', 14) + ' Reset Simulation</button>' +
      '    </div>' +
      '  </div>' +

      '  <div class="card card-glass" style="padding:14px 18px;">' +
      '    <div class="muted" style="font-size:0.72rem;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:10px;">Quick Scenario Presets</div>' +
      '    <div class="row" style="flex-wrap:wrap;gap:8px;">' +
      '      <button type="button" class="chip" data-sim-preset="cut-food">Cut Food 25%</button>' +
      '      <button type="button" class="chip" data-sim-preset="no-shopping">No Shopping</button>' +
      '      <button type="button" class="chip" data-sim-preset="cancel-subs">Cancel Subscriptions</button>' +
      '      <button type="button" class="chip" data-sim-preset="weekend-trip">Weekend Trip (+₹2,500)</button>' +
      '      <button type="button" class="chip" data-sim-preset="extra-income">Extra Income (+₹3,000)</button>' +
      '    </div>' +
      '  </div>' +

      '  <div class="sim-layout">' +
      '    <div class="sim-controls card card-glass" id="sim-controls-panel">' +
      '      <div class="card-header" style="margin-bottom:16px;">' +
      '        <div><h3 class="card-title">Projection Controls</h3>' +
      '        <p class="card-subtitle">Smooth real-time inputs — focus stays locked</p></div>' +
      '      </div>' +
      '      <div class="stack" style="gap:18px;">' +
      '        <div class="form-group" style="gap:7px;">' +
      '          <div class="row-between" style="font-size:0.86rem;">' +
      '            <label for="sim-impulse" style="font-weight:600;color:var(--text-primary,#0f172a);">One-Time Impulse Purchase</label>' +
      '            <span id="sim-val-impulse" class="mono" style="font-weight:600;color:var(--amber-700,#b45309);">' + esc(fmtMoney(scenario.oneTimePurchase, currency)) + '</span>' +
      '          </div>' +
      '          <input id="sim-impulse" type="range" class="sim-slider" min="0" max="' + impulseMax + '" step="100" value="' + scenario.oneTimePurchase + '" style="--fill:' + initImpFill + ';">' +
      '          <div class="row-between muted mono" style="font-size:0.72rem;"><span>₹0</span><span>' + esc(fmtCompact(impulseMax)) + '</span></div>' +
      '        </div>' +

      '        <div class="form-group" style="gap:7px;">' +
      '          <div class="row-between" style="font-size:0.86rem;">' +
      '            <label for="sim-income" style="font-weight:600;color:var(--text-primary,#0f172a);">Income Change</label>' +
      '            <span id="sim-val-income" class="mono" style="font-weight:600;color:var(--text-secondary,#334155);">' + esc(fmtMoney(scenario.incomeDelta, currency, true)) + '</span>' +
      '          </div>' +
      '          <input id="sim-income" type="range" class="sim-slider" min="-10000" max="20000" step="500" value="' + scenario.incomeDelta + '" style="--fill:' + initIncFill + ';">' +
      '          <div class="row-between muted mono" style="font-size:0.72rem;"><span>-₹10k</span><span>₹0</span><span>+₹20k</span></div>' +
      '        </div>' +

      '        <div style="border-top:1px solid var(--border-subtle,rgba(15,23,42,0.07));padding-top:16px;">' +
      '          <div style="font-size:0.72rem;font-weight:600;margin-bottom:12px;text-transform:uppercase;letter-spacing:0.06em;" class="muted">Category Adjustments (%)</div>' +
      '          <div class="stack" style="gap:14px;">' + catSlidersHtml + '</div>' +
      '        </div>' +

      '        <div style="border-top:1px solid var(--border-subtle,rgba(15,23,42,0.07));padding-top:16px;">' +
      '          <div class="form-group" style="gap:8px;">' +
      '            <div class="row-between" style="font-size:0.86rem;">' +
      '              <label for="sim-budget-range" style="font-weight:600;color:var(--text-primary,#0f172a);">Custom Monthly Budget</label>' +
      '              <button type="button" class="btn btn-ghost btn-sm" id="sim-budget-use-current" style="padding:3px 9px;font-size:0.74rem;">Use Current</button>' +
      '            </div>' +
      '            <div class="row" style="gap:10px;align-items:center;">' +
      '              <input id="sim-budget-range" type="range" class="sim-slider" style="flex:1;--fill:' + initBgtFill + ';" min="' + budgetMin + '" max="' + budgetMax + '" step="500" value="' + currentBudgetSliderVal + '">' +
      '              <input id="sim-budget-num" type="number" class="form-control mono" style="width:108px;padding:7px 10px;" min="1" step="1" value="' + Math.round(currentBudgetSliderVal) + '">' +
      '            </div>' +
      '            <div id="sim-budget-note" class="muted" style="font-size:0.74rem;">Current budget: <span class="mono">' + esc(fmtMoney(baseBudget, currency)) + '</span></div>' +
      '          </div>' +
      '        </div>' +

      '        <div style="border-top:1px solid var(--border-subtle,rgba(15,23,42,0.07));padding-top:16px;">' +
      '          <div class="row-between" style="margin-bottom:10px;gap:8px;">' +
      '            <span style="font-size:0.72rem;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;" class="muted">Cancel Recurring Payments</span>' +
      '            <span id="sim-sub-savings-total" class="mono" style="font-size:0.78rem;font-weight:600;color:var(--emerald-700,#047857);">₹0/mo saved</span>' +
      '          </div>' +
      '          <div class="stack" style="gap:8px;">' + subsHtml + '</div>' +
      '        </div>' +
      '      </div>' +
      '    </div>' +

      '    <div class="sim-results stack" style="gap:16px;">' +
      '      <div id="sim-liquid-stage"></div>' +
      '      <div id="sim-compare-cards"></div>' +
      '      <div id="sim-score-compare"></div>' +
      '      <div class="card card-glass" id="sim-chart-container">' +
      '        <div class="card-header">' +
      '          <div><h3 class="card-title">Current vs Simulated Comparison</h3>' +
      '          <p class="card-subtitle">Live impact preview ' + estimateBadge('Estimate') + '</p></div>' +
      '        </div>' +
      '        <div class="chart-box"><canvas id="chart-sim-compare"></canvas></div>' +
      '      </div>' +
      '      <div id="sim-risk-diff"></div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    var impulseEl = container.querySelector('#sim-impulse');
    var incomeEl = container.querySelector('#sim-income');
    var budgetRangeEl = container.querySelector('#sim-budget-range');
    var budgetNumEl = container.querySelector('#sim-budget-num');
    var budgetNoteEl = container.querySelector('#sim-budget-note');
    var useCurrentBudgetBtn = container.querySelector('#sim-budget-use-current');
    var rafPending = false;

    function buildSimPayload() {
      var extraByCategory = {};
      SIM_CATEGORIES.forEach(function (catId) {
        var base = safeNum(catSpendMap[catId], 0);
        var pct = safeNum(scenario.categoryPct[catId], 0);
        extraByCategory[catId] = Math.round(base * (pct / 100));
      });
      return {
        extraByCategory: extraByCategory,
        oneTimePurchase: safeNum(scenario.oneTimePurchase, 0),
        incomeDelta: safeNum(scenario.incomeDelta, 0),
        cancelSubscriptionKeys: scenario.cancelSubscriptionKeys.slice(),
        reduceTopCategoryPct: 0,
        customMonthlyBudget: scenario.customMonthlyBudget
      };
    }

    function updateControlReadouts() {
      updateSliderFill(impulseEl);
      updateSliderFill(incomeEl);
      updateSliderFill(budgetRangeEl);

      var impRead = container.querySelector('#sim-val-impulse');
      if (impRead) impRead.textContent = fmtMoney(scenario.oneTimePurchase, currency);

      var incRead = container.querySelector('#sim-val-income');
      if (incRead) {
        incRead.textContent = fmtMoney(scenario.incomeDelta, currency, true);
        incRead.style.color = scenario.incomeDelta > 0
          ? 'var(--emerald-700,#047857)'
          : scenario.incomeDelta < 0
          ? 'var(--rose-700,#be123c)'
          : 'var(--text-secondary,#334155)';
      }

      SIM_CATEGORIES.forEach(function (catId) {
        var slider = container.querySelector('[data-sim-cat="' + catId + '"]');
        updateSliderFill(slider);
        var el = container.querySelector('#sim-val-cat-' + catId);
        if (!el) return;
        var base = safeNum(catSpendMap[catId], 0);
        var pct = safeNum(scenario.categoryPct[catId], 0);
        var deltaAmt = Math.round(base * (pct / 100));
        el.textContent = (pct > 0 ? '+' : '') + pct + '% (' + fmtMoney(deltaAmt, currency, true) + ')';
        el.style.color = pct < 0
          ? 'var(--emerald-700,#047857)'
          : pct > 0
          ? 'var(--amber-700,#b45309)'
          : 'var(--text-secondary,#334155)';
      });

      var savedSubsTotal = 0;
      recurring.forEach(function (sub) {
        var key = sub.key || sub.title;
        if (scenario.cancelSubscriptionKeys.indexOf(key) !== -1) {
          savedSubsTotal += safeNum(sub.estimatedMonthly != null ? sub.estimatedMonthly : sub.avgAmount, 0);
        }
      });
      var subTotalEl = container.querySelector('#sim-sub-savings-total');
      if (subTotalEl) subTotalEl.textContent = fmtMoney(savedSubsTotal, currency) + '/mo saved';
    }

    function updateBudgetNote(isFallback) {
      if (!budgetNoteEl) return;
      if (isFallback) {
        budgetNoteEl.innerHTML = 'Must be &ge; ₹1 — using current budget (<span class="mono">' + esc(fmtMoney(baseBudget, currency)) + '</span>).';
      } else {
        budgetNoteEl.innerHTML = 'Current budget: <span class="mono">' + esc(fmtMoney(baseBudget, currency)) + '</span>';
      }
    }

    function syncControlInputsFromState() {
      if (impulseEl) impulseEl.value = String(scenario.oneTimePurchase);
      if (incomeEl) incomeEl.value = String(scenario.incomeDelta);
      SIM_CATEGORIES.forEach(function (catId) {
        var slider = container.querySelector('[data-sim-cat="' + catId + '"]');
        if (slider) slider.value = String(scenario.categoryPct[catId] || 0);
      });
      var bv = scenario.customMonthlyBudget != null ? scenario.customMonthlyBudget : (baseBudget || 10000);
      if (budgetRangeEl) budgetRangeEl.value = String(bv);
      if (budgetNumEl) budgetNumEl.value = String(Math.round(bv));
      updateBudgetNote(false);
      container.querySelectorAll('[data-sim-sub]').forEach(function (cb) {
        var key = cb.getAttribute('data-sim-sub');
        cb.checked = scenario.cancelSubscriptionKeys.indexOf(key) !== -1;
      });
      updateControlReadouts();
    }

    function renderComparisonCard(title, curText, simText, deltaText, deltaTone, isEst) {
      var toneColor = deltaTone === 'good'
        ? 'var(--emerald-700,#047857)'
        : deltaTone === 'bad'
        ? 'var(--rose-700,#be123c)'
        : 'var(--text-muted,#64748b)';
      return (
        '<div class="kpi-card" style="padding:15px 17px;">' +
        '  <div class="row-between" style="gap:6px;margin-bottom:8px;flex-wrap:wrap;">' +
        '    <span class="kpi-label" style="margin:0;">' + esc(title) + '</span>' +
        (isEst ? estimateBadge('Estimate') : '') +
        '  </div>' +
        '  <div class="row-between" style="align-items:baseline;gap:8px;flex-wrap:wrap;">' +
        '    <span class="muted mono" style="font-size:0.84rem;text-decoration:line-through;opacity:0.75;">' + esc(curText) + '</span>' +
        '    <span class="kpi-value mono" style="font-size:1.38rem;margin:0;color:var(--text-primary,#0f172a);">' + esc(simText) + '</span>' +
        '  </div>' +
        '  <div class="kpi-delta mono" style="margin-top:6px;font-size:0.77rem;font-weight:600;color:' + toneColor + ';">' + esc(deltaText) + '</div>' +
        '</div>'
      );
    }

    function updateSimulatorResults() {
      updateControlReadouts();
      if (!analytics().runWhatIfSimulation) return;

      var simResult = analytics().runWhatIfSimulation(
        state.transactions,
        state.budgets,
        monthKey,
        buildSimPayload()
      );
      var bSum = simResult.baselineSummary || {};
      var sSum = simResult.simulatedSummary || {};
      var bRisk = simResult.baselineRisk || { healthScore: { score: 0, grade: '—', label: '—' }, alerts: [] };
      var sRisk = simResult.simulatedRisk || { healthScore: { score: 0, grade: '—', label: '—' }, alerts: [] };
      var d = simResult.delta || {};

      var balDelta = safeNum(d.balance, safeNum(sSum.balance) - safeNum(bSum.balance));
      var expDelta = safeNum(d.expenses, safeNum(sSum.expenses) - safeNum(bSum.expenses));
      var bPctDelta = safeNum(d.budgetUsedPct, safeNum(sSum.budgetUsedPct) - safeNum(bSum.budgetUsedPct));
      var scoreBase = bRisk.healthScore && bRisk.healthScore.score != null ? Math.round(bRisk.healthScore.score) : 0;
      var scoreSim = sRisk.healthScore && sRisk.healthScore.score != null ? Math.round(sRisk.healthScore.score) : 0;
      var scoreDelta = Math.round(safeNum(d.healthScore, scoreSim - scoreBase));

      // Sculptural Liquid Balance Projection Meter
      var meterEl = container.querySelector('#sim-liquid-stage');
      if (meterEl) {
        var refScale = Math.max(1000, safeNum(sSum.income, 0), safeNum(bSum.income, 0), safeNum(sSum.budgetTotal, 0), Math.abs(safeNum(sSum.balance, 0)), Math.abs(safeNum(bSum.balance, 0)));
        var simFillPct = safeNum(sSum.balance, 0) <= 0 ? 4 : Math.max(8, Math.min(100, (safeNum(sSum.balance, 0) / refScale) * 100));
        var baseMarkPct = safeNum(bSum.balance, 0) <= 0 ? 2 : Math.max(2, Math.min(98, (safeNum(bSum.balance, 0) / refScale) * 100));
        var fluidGrad = safeNum(sSum.balance, 0) < 0
          ? 'linear-gradient(90deg, #e11d48 0%, #fb7185 100%)'
          : simFillPct < 22
          ? 'linear-gradient(90deg, #d97706 0%, #f59e0b 100%)'
          : 'linear-gradient(90deg, #059669 0%, #10b981 55%, #8b5cf6 100%)';
        var pillCls = balDelta > 0 ? 'badge-emerald' : balDelta < 0 ? 'badge-critical' : 'badge-muted';

        meterEl.innerHTML =
          '<div class="card card-glass" style="padding:20px 22px;">' +
          '  <div class="row-between" style="flex-wrap:wrap;gap:10px;align-items:flex-end;margin-bottom:14px;">' +
          '    <div>' +
          '      <div class="row" style="gap:8px;align-items:center;margin-bottom:4px;">' +
          '        <span class="muted" style="font-size:0.72rem;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Projected Liquid Balance</span>' +
          estimateBadge('Estimate') +
          '      </div>' +
          '      <div style="font-size:clamp(2rem,3.6vw,2.75rem);font-weight:700;letter-spacing:-0.03em;line-height:1.05;color:' + (safeNum(sSum.balance, 0) < 0 ? 'var(--rose-700,#be123c)' : 'var(--text-primary,#0f172a)') + ';">' +
          esc(fmtMoney(sSum.balance, currency)) + '</div>' +
          '    </div>' +
          '    <span class="sim-delta-pill badge ' + pillCls + ' mono" style="font-size:0.84rem;padding:6px 12px;">' +
          (balDelta === 0 ? 'No change' : esc(fmtMoney(balDelta, currency, true))) + '</span>' +
          '  </div>' +
          '  <div class="sim-liquid-meter" style="position:relative;height:14px;border-radius:999px;background:rgba(15,23,42,0.06);overflow:hidden;">' +
          '    <div style="position:absolute;inset:0 auto 0 0;width:' + simFillPct.toFixed(1) + '%;background:' + fluidGrad + ';border-radius:999px;transition:width 180ms ease;"></div>' +
          '    <div title="Baseline balance: ' + esc(fmtMoney(bSum.balance, currency)) + '" style="position:absolute;top:-2px;bottom:-2px;left:' + baseMarkPct.toFixed(1) + '%;width:2.5px;background:#0f172a;border-radius:99px;opacity:0.65;"></div>' +
          '  </div>' +
          '  <div class="row-between muted" style="font-size:0.74rem;margin-top:8px;">' +
          '    <span>Baseline marker: <strong class="mono" style="color:var(--text-secondary,#334155);">' + esc(fmtMoney(bSum.balance, currency)) + '</strong></span>' +
          '    <span>Scale cap: <span class="mono">' + esc(fmtCompact(refScale)) + '</span></span>' +
          '  </div>' +
          '</div>';
      }

      var curDays = formatDaysLeft(bSum.daysUntilExhaustion);
      var simDays = formatDaysLeft(sSum.daysUntilExhaustion);
      var daysDeltaText = 'No change';
      var daysTone = 'neutral';
      if (bSum.daysUntilExhaustion == null && sSum.daysUntilExhaustion != null) {
        if (sSum.isCurrentMonth && safeNum(sSum.remainingDays, 0) > 0 && sSum.daysUntilExhaustion < sSum.remainingDays) {
          daysDeltaText = 'Now projected to run out before month-end';
          daysTone = 'bad';
        } else if (sSum.daysUntilExhaustion <= 15) {
          daysDeltaText = 'Est. runway: ' + formatDaysLeft(sSum.daysUntilExhaustion);
          daysTone = sSum.daysUntilExhaustion <= 7 ? 'bad' : 'neutral';
        } else {
          daysDeltaText = 'Covers remaining days comfortably';
          daysTone = 'good';
        }
      } else if (bSum.daysUntilExhaustion != null && sSum.daysUntilExhaustion == null) {
        daysDeltaText = 'Projected to stay positive all month!';
        daysTone = 'good';
      } else if (bSum.daysUntilExhaustion != null && sSum.daysUntilExhaustion != null) {
        var dd = Math.round(sSum.daysUntilExhaustion - bSum.daysUntilExhaustion);
        daysDeltaText = dd === 0 ? 'Unchanged runway' : (dd > 0 ? '+' + dd + ' days runway' : dd + ' days runway');
        daysTone = dd > 0 ? 'good' : (dd < 0 ? 'bad' : 'neutral');
      }

      var compareEl = container.querySelector('#sim-compare-cards');
      if (compareEl) {
        compareEl.innerHTML =
          '<div class="compare-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">' +
          renderComparisonCard(
            'Balance',
            fmtMoney(bSum.balance, currency),
            fmtMoney(sSum.balance, currency),
            (balDelta === 0 ? 'No change' : fmtMoney(balDelta, currency, true) + ' vs current'),
            balDelta > 0 ? 'good' : (balDelta < 0 ? 'bad' : 'neutral'),
            true
          ) +
          renderComparisonCard(
            'Expenses',
            fmtMoney(bSum.expenses, currency),
            fmtMoney(sSum.expenses, currency),
            (expDelta === 0 ? 'No change' : fmtMoney(expDelta, currency, true) + ' vs current'),
            expDelta < 0 ? 'good' : (expDelta > 0 ? 'bad' : 'neutral'),
            true
          ) +
          renderComparisonCard(
            'Budget Used',
            Math.round(safeNum(bSum.budgetUsedPct, 0)) + '%',
            Math.round(safeNum(sSum.budgetUsedPct, 0)) + '%',
            (Math.round(bPctDelta) === 0 ? 'No change' : (bPctDelta > 0 ? '+' : '') + Math.round(bPctDelta) + '% pts'),
            bPctDelta < 0 ? 'good' : (bPctDelta > 0 ? 'bad' : 'neutral'),
            true
          ) +
          renderComparisonCard(
            'Projected Days Left',
            curDays,
            simDays,
            daysDeltaText,
            daysTone,
            true
          ) +
          '</div>';
      }

      var scoreEl = container.querySelector('#sim-score-compare');
      if (scoreEl) {
        var deltaCls = scoreDelta > 0 ? 'badge-emerald' : scoreDelta < 0 ? 'badge-critical' : 'badge-muted';
        scoreEl.innerHTML =
          '<div class="card card-glass">' +
          '  <div class="row-between" style="flex-wrap:wrap;gap:12px;margin-bottom:10px;">' +
          '    <div><h3 class="card-title">Health Score Impact</h3>' +
          '    <p class="card-subtitle">Current score vs simulated scenario ' + estimateBadge('Estimate') + '</p></div>' +
          '    <span class="badge ' + deltaCls + ' mono" style="font-size:0.88rem;padding:6px 12px;">' +
          (scoreDelta > 0 ? '+' : '') + scoreDelta + ' pts</span>' +
          '  </div>' +
          '  <div class="row" style="justify-content:space-around;flex-wrap:wrap;gap:16px;padding:8px 0;">' +
          '    <div style="text-align:center;">' +
          renderGauge(bRisk.healthScore, 130) +
          '      <div class="muted" style="font-size:0.78rem;margin-top:6px;">Current</div>' +
          '    </div>' +
          '    <div style="display:flex;align-items:center;color:var(--lavender-600,#7c3aed);">' +
          icon('chevronRight', 28) +
          '    </div>' +
          '    <div style="text-align:center;">' +
          renderGauge(sRisk.healthScore, 130) +
          '      <div style="font-size:0.78rem;margin-top:6px;font-weight:600;color:var(--text-primary,#0f172a);">Simulated (Estimate)</div>' +
          '    </div>' +
          '  </div>' +
          '</div>';
      }

      if (charts().renderWhatIfComparisonChart) {
        charts().renderWhatIfComparisonChart('chart-sim-compare', simResult);
      }

      // Risk impact diff — exclude alerts superseded by equal/worse alert for same rule
      var rawResolved = safeArray(simResult.resolvedAlerts);
      var newlyTriggered = safeArray(simResult.newlyTriggeredAlerts);
      var simActiveAlerts = safeArray(sRisk.alerts).filter(isActionableAlert);
      var escalatedByRule = {};
      var resolved = rawResolved.filter(function (a) {
        if (!isActionableAlert(a)) return false;
        var aRank = SEVERITY_RANK[a.severity] != null ? SEVERITY_RANK[a.severity] : 9;
        var superseding = simActiveAlerts.find(function (s) {
          if (s.id === a.id || s.ruleId !== a.ruleId) return false;
          if (a.category && s.category && s.category !== a.category) return false;
          var sRank = SEVERITY_RANK[s.severity] != null ? SEVERITY_RANK[s.severity] : 9;
          return sRank <= aRank;
        });
        if (superseding) {
          escalatedByRule[superseding.id] = a.title;
          return false;
        }
        return true;
      });

      var diffEl = container.querySelector('#sim-risk-diff');
      if (diffEl) {
        var resolvedHtml = resolved.length > 0
          ? resolved.map(function (a) {
              return '<div style="padding:11px 13px;border-radius:14px;border:1px solid rgba(5,150,105,0.22);background:rgba(209,250,229,0.45);">' +
                '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:5px;">' +
                '<span class="badge badge-emerald">Resolved</span>' +
                '<span class="badge ' + severityBadgeClass(a.severity) + '">' + esc(severityLabel(a.severity)) + '</span>' +
                '</div>' +
                '<div style="font-weight:600;font-size:0.88rem;color:var(--text-primary,#0f172a);">' + esc(a.title) + '</div>' +
                (a.reason ? '<div class="muted" style="font-size:0.8rem;margin-top:3px;">' + esc(a.reason) + '</div>' : '') +
                '</div>';
            }).join('')
          : '<div class="muted" style="font-size:0.84rem;">No existing alerts resolved by this change. Try cutting a top category or cancelling subscriptions.</div>';

        var newHtml = newlyTriggered.length > 0
          ? newlyTriggered.map(function (a) {
              var replacedTitle = escalatedByRule[a.id];
              return '<div style="padding:11px 13px;border-radius:14px;border:1px solid rgba(225,29,72,0.22);background:rgba(255,228,230,0.45);">' +
                '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:5px;">' +
                '<span class="badge ' + (replacedTitle ? 'badge-high' : 'badge-critical') + '">' + (replacedTitle ? 'Escalated' : 'New Risk') + '</span>' +
                '<span class="badge ' + severityBadgeClass(a.severity) + '">' + esc(severityLabel(a.severity)) + '</span>' +
                '</div>' +
                '<div style="font-weight:600;font-size:0.88rem;color:var(--text-primary,#0f172a);">' + esc(a.title) + '</div>' +
                (replacedTitle ? '<div style="font-size:0.76rem;color:var(--amber-700,#b45309);margin-top:2px;">Escalated from: ' + esc(replacedTitle) + '</div>' : '') +
                (a.reason ? '<div class="muted" style="font-size:0.8rem;margin-top:3px;">' + esc(a.reason) + '</div>' : '') +
                '</div>';
            }).join('')
          : '<div class="muted" style="font-size:0.84rem;">No new risks triggered in this scenario.</div>';

        diffEl.innerHTML =
          '<div class="grid-2">' +
          '  <div class="card card-glass">' +
          '    <div class="row-between" style="margin-bottom:10px;">' +
          '      <h4 style="margin:0;color:var(--emerald-700,#047857);">Resolved Risks</h4>' +
          '      <span class="badge badge-emerald mono">' + resolved.length + '</span>' +
          '    </div>' +
          '    <div class="stack" style="gap:8px;">' + resolvedHtml + '</div>' +
          '  </div>' +
          '  <div class="card card-glass">' +
          '    <div class="row-between" style="margin-bottom:10px;">' +
          '      <h4 style="margin:0;color:var(--rose-700,#be123c);">Newly Triggered Risks</h4>' +
          '      <span class="badge ' + (newlyTriggered.length > 0 ? 'badge-critical' : 'badge-muted') + ' mono">' + newlyTriggered.length + '</span>' +
          '    </div>' +
          '    <div class="stack" style="gap:8px;">' + newHtml + '</div>' +
          '  </div>' +
          '</div>';
      }
    }

    function scheduleUpdate() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(function () {
        rafPending = false;
        updateSimulatorResults();
      });
    }

    if (impulseEl) {
      impulseEl.addEventListener('input', function () {
        scenario.oneTimePurchase = Math.max(0, Number(impulseEl.value) || 0);
        scheduleUpdate();
      });
    }
    if (incomeEl) {
      incomeEl.addEventListener('input', function () {
        scenario.incomeDelta = Number(incomeEl.value) || 0;
        scheduleUpdate();
      });
    }
    container.querySelectorAll('[data-sim-cat]').forEach(function (el) {
      el.addEventListener('input', function () {
        var cid = el.getAttribute('data-sim-cat');
        scenario.categoryPct[cid] = Number(el.value) || 0;
        scheduleUpdate();
      });
    });
    if (budgetRangeEl) {
      budgetRangeEl.addEventListener('input', function () {
        var v = Number(budgetRangeEl.value);
        if (Number.isFinite(v) && v >= 1) {
          scenario.customMonthlyBudget = v;
          if (budgetNumEl) budgetNumEl.value = String(Math.round(v));
          updateBudgetNote(false);
        } else {
          scenario.customMonthlyBudget = null;
          updateBudgetNote(true);
        }
        scheduleUpdate();
      });
    }
    if (budgetNumEl) {
      budgetNumEl.addEventListener('input', function () {
        var raw = String(budgetNumEl.value || '').trim();
        var v = Number(raw);
        if (!raw || !Number.isFinite(v) || v < 1) {
          scenario.customMonthlyBudget = null;
          if (budgetRangeEl) budgetRangeEl.value = String(Math.min(budgetMax, Math.max(budgetMin, baseBudget || 10000)));
          updateBudgetNote(true);
        } else {
          scenario.customMonthlyBudget = v;
          if (budgetRangeEl) budgetRangeEl.value = String(Math.min(budgetMax, Math.max(budgetMin, v)));
          updateBudgetNote(false);
        }
        scheduleUpdate();
      });
    }
    if (useCurrentBudgetBtn) {
      useCurrentBudgetBtn.addEventListener('click', function () {
        scenario.customMonthlyBudget = null;
        var bv = baseBudget || 10000;
        if (budgetRangeEl) budgetRangeEl.value = String(bv);
        if (budgetNumEl) budgetNumEl.value = String(Math.round(bv));
        updateBudgetNote(false);
        updateSimulatorResults();
      });
    }
    container.querySelectorAll('[data-sim-sub]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var key = cb.getAttribute('data-sim-sub');
        var idx = scenario.cancelSubscriptionKeys.indexOf(key);
        if (cb.checked && idx === -1) scenario.cancelSubscriptionKeys.push(key);
        if (!cb.checked && idx !== -1) scenario.cancelSubscriptionKeys.splice(idx, 1);
        updateSimulatorResults();
      });
    });

    function applyPreset(preset) {
      if (preset === 'reset') {
        scenario = viewState.simScenario = defaultSimScenario();
      } else if (preset === 'cut-food') {
        scenario.categoryPct.food = -25;
      } else if (preset === 'no-shopping') {
        scenario.categoryPct.shopping = -100;
      } else if (preset === 'cancel-subs') {
        scenario.cancelSubscriptionKeys = recurring.map(function (r) { return r.key || r.title; });
      } else if (preset === 'weekend-trip') {
        scenario.oneTimePurchase = Math.min(impulseMax, 2500);
      } else if (preset === 'extra-income') {
        scenario.incomeDelta = 3000;
      }
      syncControlInputsFromState();
      updateSimulatorResults();
    }

    container.querySelectorAll('[data-sim-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyPreset(btn.getAttribute('data-sim-preset'));
      });
    });
    var resetTop = container.querySelector('#sim-reset-top');
    if (resetTop) {
      resetTop.addEventListener('click', function () { applyPreset('reset'); });
    }

    updateSimulatorResults();
  }

  /* =========================================================================
   * 3. SPENDING HEATMAP VIEW
   * ========================================================================= */
  function renderHeatmap(container, ctx) {
    var state = ctx.state;
    var currency = state.currency || 'INR';
    var monthKey = ctx.monthKey;
    var heatMode = ctx.heatMode || viewState.heatMode || 'month';
    var hm = analytics().getHeatmapData
      ? analytics().getHeatmapData(state.transactions, heatMode === 'month' ? monthKey : 'rolling-90', 90)
      : { cells: [], maxSpend: 0, totalSpend: 0, activeDays: 0, avgActiveDay: 0, matrix: { days: [], categories: [], grid: [], maxCell: 0 } };

    var cells = safeArray(hm.cells);
    var peakCell = null;
    cells.forEach(function (c) {
      if (safeNum(c.total, 0) > 0 && (!peakCell || c.total > peakCell.total)) peakCell = c;
    });

    var selDate = ctx.selectedHeatDate || viewState.selectedHeatDate;
    var cellExists = cells.some(function (c) { return c.date === selDate; });
    if (!cellExists) {
      if (peakCell) selDate = peakCell.date;
      else if (cells.length > 0) selDate = cells[cells.length - 1].date;
      else selDate = utils().todayIso ? utils().todayIso() : '';
    }
    viewState.selectedHeatDate = selDate;

    function buildDayInspectorHtml(dateStr) {
      var dayTxs = safeArray(state.transactions).filter(function (t) { return t.date === dateStr; });
      var daySpent = 0;
      var dayIncome = 0;
      dayTxs.forEach(function (t) {
        if (t.type === 'income') dayIncome += safeNum(t.amount, 0);
        else daySpent += safeNum(t.amount, 0);
      });
      var txListHtml = dayTxs.length > 0
        ? '<div class="stack" style="gap:0;margin-top:12px;">' +
          dayTxs.map(function (tx, i) {
            var meta = catMeta(tx.category);
            var isInc = tx.type === 'income';
            var border = i > 0 ? 'border-top:1px solid var(--border-subtle,rgba(15,23,42,0.07));' : '';
            return (
              '<div class="row-between" style="padding:12px 4px;gap:10px;' + border + '">' +
              '  <div style="min-width:0;">' +
              '    <div class="row" style="gap:7px;flex-wrap:wrap;align-items:center;">' +
              '      <span style="width:8px;height:8px;border-radius:999px;background:' + esc(meta.color) + ';display:inline-block;"></span>' +
              '      <span style="font-weight:600;font-size:0.9rem;color:var(--text-primary,#0f172a);">' + esc(tx.title || meta.label) + '</span>' +
              '      <span class="badge badge-muted" style="font-size:0.71rem;">' + esc(meta.label) + '</span>' +
              (tx.recurring ? '<span class="badge badge-low" style="font-size:0.71rem;">Recurring</span>' : '') +
              '    </div>' +
              (tx.note ? '<div class="muted" style="font-size:0.78rem;margin-top:3px;padding-left:15px;">' + esc(tx.note) + '</div>' : '') +
              '  </div>' +
              '  <div class="row" style="gap:6px;align-items:center;flex-shrink:0;">' +
              '    <span class="mono" style="font-weight:600;color:' + (isInc ? 'var(--emerald-700,#047857)' : 'var(--rose-700,#be123c)') + ';">' +
              esc(fmtMoney(isInc ? tx.amount : -tx.amount, currency, true)) + '</span>' +
              '    <button type="button" class="btn btn-icon btn-ghost btn-sm" title="Edit transaction" data-hm-edit="' + esc(tx.id) + '">' + icon('edit', 14) + '</button>' +
              '    <button type="button" class="btn btn-icon btn-ghost btn-sm" title="Delete transaction" data-hm-del="' + esc(tx.id) + '">' + icon('trash', 14) + '</button>' +
              '  </div>' +
              '</div>'
            );
          }).join('') +
          '</div>'
        : '<div class="empty-state" style="padding:22px 12px;margin-top:8px;">' +
          '<p class="muted" style="margin:0;">No transactions recorded on ' + esc(fmtDate(dateStr)) + '.</p></div>';

      return (
        '<div class="row-between" style="flex-wrap:wrap;gap:10px;align-items:flex-start;">' +
        '  <div>' +
        '    <div class="muted" style="font-size:0.71rem;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Selected Day Inspector</div>' +
        '    <h3 style="margin:4px 0 0;font-size:1.18rem;color:var(--text-primary,#0f172a);">' + esc(fmtDate(dateStr)) + '</h3>' +
        '  </div>' +
        '  <button type="button" class="btn btn-primary btn-sm" id="btn-hm-add-tx" data-date="' + esc(dateStr) + '">' +
        icon('plus', 14) + ' Add Transaction on This Date</button>' +
        '</div>' +
        '<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:12px;">' +
        '  <span class="badge badge-critical mono">Spent: ' + esc(fmtMoney(daySpent, currency)) + '</span>' +
        '  <span class="badge badge-emerald mono">Income: ' + esc(fmtMoney(dayIncome, currency)) + '</span>' +
        '  <span class="badge badge-muted mono">Transactions: ' + dayTxs.length + '</span>' +
        '</div>' +
        txListHtml
      );
    }

    var gridHtml = '';
    if (heatMode === 'month') {
      var weekdayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
        .map(function (d) { return '<div class="muted" style="text-align:center;font-size:0.72rem;font-weight:600;padding-bottom:6px;letter-spacing:0.04em;">' + d + '</div>'; })
        .join('');
      var firstWeekday = cells.length > 0 ? safeNum(cells[0].weekday, 0) : 0;
      var blanks = '';
      for (var b = 0; b < firstWeekday; b++) {
        blanks += '<div style="visibility:hidden;"></div>';
      }
      var dayCells = cells.map(function (c) {
        var lvl = Math.max(0, Math.min(4, safeNum(c.level, 0)));
        var isSel = c.date === selDate;
        var tip = fmtDate(c.date) + ' · Spent: ' + fmtMoney(c.total, currency) + ' (' + c.count + ' tx)';
        return (
          '<button type="button" class="heatmap-cell heat-' + lvl + (isSel ? ' selected' : '') + '"' +
          ' data-heat-date="' + esc(c.date) + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' +
          '  <span class="mono" style="font-size:0.75rem;font-weight:600;">' + esc(c.day) + '</span>' +
          '  <span class="mono" style="font-size:0.69rem;opacity:0.88;">' + (c.total > 0 ? esc(fmtCompact(c.total)) : '') + '</span>' +
          '</button>'
        );
      }).join('');
      gridHtml =
        '<div class="heatmap-grid" style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px;">' +
        weekdayHeaders + blanks + dayCells +
        '</div>';
    } else {
      var rollingCells = cells.map(function (c) {
        var lvl = Math.max(0, Math.min(4, safeNum(c.level, 0)));
        var isSel = c.date === selDate;
        var tip = fmtDate(c.date) + ' · Spent: ' + fmtMoney(c.total, currency) + ' (' + c.count + ' tx)';
        return (
          '<button type="button" class="heatmap-cell heat-' + lvl + (isSel ? ' selected' : '') + '"' +
          ' data-heat-date="' + esc(c.date) + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '"></button>'
        );
      }).join('');
      var startLabel = cells.length > 0 ? fmtShortDate(cells[0].date) : '';
      var endLabel = cells.length > 0 ? fmtShortDate(cells[cells.length - 1].date) : '';
      gridHtml =
        '<div class="heatmap-wrap">' +
        '  <div>' + rollingCells + '</div>' +
        '  <div class="row-between muted mono" style="font-size:0.74rem;margin-top:8px;"><span>' + esc(startLabel) + '</span><span>' + esc(endLabel) + '</span></div>' +
        '</div>';
    }

    var matrix = hm.matrix || { days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], categories: [], grid: [], maxCell: 0 };
    var mDays = safeArray(matrix.days);
    var mCats = safeArray(matrix.categories);
    var mGrid = safeArray(matrix.grid);
    var maxCell = Math.max(0, safeNum(matrix.maxCell, 0));

    var hotspot = null;
    var matrixHtml = '';
    if (mCats.length > 0 && mDays.length > 0) {
      var headCells = '<th>Day</th>' + mCats.map(function (cid) {
        var meta = catMeta(typeof cid === 'string' ? cid : (cid.id || 'other'));
        return '<th style="text-align:center;">' + esc(meta.label) + '</th>';
      }).join('');

      var bodyRows = mDays.map(function (dayName, rIdx) {
        var row = safeArray(mGrid[rIdx]);
        var cols = mCats.map(function (cid, cIdx) {
          var meta = catMeta(typeof cid === 'string' ? cid : (cid.id || 'other'));
          var val = safeNum(row[cIdx], 0);
          if (val > 0 && (!hotspot || val > hotspot.val)) {
            hotspot = { day: dayName, category: meta.label, val: val };
          }
          var lvl = 0;
          if (val > 0 && maxCell > 0) {
            var ratio = val / maxCell;
            lvl = ratio > 0.75 ? 4 : ratio > 0.5 ? 3 : ratio > 0.25 ? 2 : 1;
          }
          var tip = dayName + ' · ' + meta.label + ': ' + fmtMoney(val, currency);
          return '<td class="heat-' + lvl + ' mono" title="' + esc(tip) + '" style="text-align:center;font-size:0.78rem;">' +
            (val > 0 ? esc(fmtCompact(val)) : '<span class="muted">—</span>') + '</td>';
        }).join('');
        return '<tr><th style="text-align:left;">' + esc(dayName) + '</th>' + cols + '</tr>';
      }).join('');

      matrixHtml =
        '<div class="table-wrap"><table class="matrix-table"><thead><tr>' + headCells + '</tr></thead><tbody>' + bodyRows + '</tbody></table></div>';
    } else {
      matrixHtml = '<div class="empty-state" style="padding:24px;"><p class="muted">No category spending pattern data for this range yet.</p></div>';
    }

    var hotspotNote = hotspot
      ? '<span class="badge badge-emerald">Peak Hotspot: ' + esc(hotspot.day) + ' · ' + esc(hotspot.category) + ' (' + esc(fmtMoney(hotspot.val, currency)) + ')</span>'
      : '';

    container.innerHTML =
      '<div class="stack" style="gap:20px;">' +
      '  <div class="row-between" style="flex-wrap:wrap;gap:12px;">' +
      '    <div class="segmented">' +
      '      <button type="button" class="chip' + (heatMode === 'month' ? ' active' : '') + '" data-heat-mode="month">Selected Month Calendar</button>' +
      '      <button type="button" class="chip' + (heatMode === 'rolling-90' ? ' active' : '') + '" data-heat-mode="rolling-90">Last 90 Days Activity</button>' +
      '    </div>' +
      '    <div class="row" style="gap:6px;align-items:center;font-size:0.75rem;" aria-label="Heatmap intensity legend">' +
      '      <span class="muted">Less</span>' +
      '      <span class="heat-0" style="width:14px;height:14px;border-radius:4px;display:inline-block;"></span>' +
      '      <span class="heat-1" style="width:14px;height:14px;border-radius:4px;display:inline-block;"></span>' +
      '      <span class="heat-2" style="width:14px;height:14px;border-radius:4px;display:inline-block;"></span>' +
      '      <span class="heat-3" style="width:14px;height:14px;border-radius:4px;display:inline-block;"></span>' +
      '      <span class="heat-4" style="width:14px;height:14px;border-radius:4px;display:inline-block;"></span>' +
      '      <span class="muted">More</span>' +
      '    </div>' +
      '  </div>' +

      '  <div class="kpi-grid">' +
      '    <div class="kpi-card"><div class="kpi-label">Total Spent</div><div class="kpi-value mono">' + esc(fmtMoney(hm.totalSpend, currency)) + '</div><div class="kpi-delta muted">' + (heatMode === 'month' ? esc(utils().formatMonthLabel ? utils().formatMonthLabel(monthKey) : monthKey) : 'Last 90 days') + '</div></div>' +
      '    <div class="kpi-card"><div class="kpi-label">Active Spending Days</div><div class="kpi-value mono">' + esc(safeNum(hm.activeDays, 0)) + ' <span class="muted" style="font-size:0.92rem;">/ ' + cells.length + '</span></div><div class="kpi-delta muted">Days with ≥1 expense</div></div>' +
      '    <div class="kpi-card"><div class="kpi-label">Peak Day</div><div class="kpi-value mono">' + esc(peakCell ? fmtMoney(peakCell.total, currency) : '₹0') + '</div><div class="kpi-delta muted">' + esc(peakCell ? fmtDate(peakCell.date) : 'No expenses') + '</div></div>' +
      '    <div class="kpi-card"><div class="kpi-label">Daily Avg (Active)</div><div class="kpi-value mono">' + esc(fmtMoney(hm.avgActiveDay, currency)) + '</div><div class="kpi-delta muted">Average on active days</div></div>' +
      '  </div>' +

      '  <div class="card card-glass">' +
      '    <div class="card-header">' +
      '      <div><h3 class="card-title">' + (heatMode === 'month' ? 'Monthly Spending Intensity' : '90-Day Spending Activity') + '</h3>' +
      '      <p class="card-subtitle">Click any day to inspect entries or add a transaction on that date</p></div>' +
      '    </div>' +
      gridHtml +
      '  </div>' +

      '  <div class="card card-glass" id="hm-day-inspector">' +
      buildDayInspectorHtml(selDate) +
      '  </div>' +

      '  <div class="card card-glass">' +
      '    <div class="card-header">' +
      '      <div><h3 class="card-title">Day-of-Week × Category Matrix</h3>' +
      '      <p class="card-subtitle">Spot where and when spending spikes cluster</p></div>' +
      hotspotNote +
      '    </div>' +
      matrixHtml +
      '  </div>' +
      '</div>';

    container.querySelectorAll('[data-heat-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-heat-mode');
        viewState.heatMode = mode;
        if (ctx.setHeatMode) ctx.setHeatMode(mode);
        renderHeatmap(container, Object.assign({}, ctx, { heatMode: mode }));
      });
    });

    function wireInspectorButtons() {
      var addBtn = container.querySelector('#btn-hm-add-tx');
      if (addBtn) {
        addBtn.addEventListener('click', function () {
          var d = addBtn.getAttribute('data-date');
          if (ctx.openTxModal) ctx.openTxModal(null, d);
        });
      }
      container.querySelectorAll('[data-hm-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-hm-edit');
          var tx = safeArray(state.transactions).find(function (t) { return t.id === id; });
          if (tx && ctx.openTxModal) ctx.openTxModal(tx, tx.date);
        });
      });
      container.querySelectorAll('[data-hm-del]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-hm-del');
          if (ctx.deleteTx) {
            ctx.deleteTx(id);
          } else if (ui().confirmDialog && window.SW.storage && window.SW.storage.deleteTransaction) {
            var tx = safeArray(state.transactions).find(function (t) { return t.id === id; });
            ui().confirmDialog({
              title: 'Delete Transaction',
              message: 'Delete "' + ((tx && tx.title) || 'this transaction') + '"? Your balance and risk score will update immediately.',
              confirmLabel: 'Delete',
              cancelLabel: 'Cancel',
              danger: true
            }).then(function (ok) {
              if (ok) {
                var next = window.SW.storage.deleteTransaction(state, id);
                if (ctx.refresh) ctx.refresh(next);
              }
            });
          }
        });
      });
    }

    container.querySelectorAll('[data-heat-date]').forEach(function (cellEl) {
      cellEl.addEventListener('click', function () {
        var d = cellEl.getAttribute('data-heat-date');
        viewState.selectedHeatDate = d;
        if (ctx.setSelectedHeatDate) ctx.setSelectedHeatDate(d);
        container.querySelectorAll('[data-heat-date]').forEach(function (el) {
          el.classList.remove('selected');
        });
        cellEl.classList.add('selected');
        var inspector = container.querySelector('#hm-day-inspector');
        if (inspector) {
          inspector.innerHTML = buildDayInspectorHtml(d);
          wireInspectorButtons();
        }
      });
    });

    wireInspectorButtons();
  }

  /* =========================================================================
   * 4. ANALYTICS VIEW (Editorial Bento + Spending Orbit + Light Charts)
   * ========================================================================= */
  function buildAutomatedInsights(ctx) {
    var insights = [];
    var currency = ctx.state.currency || 'INR';
    var sum = ctx.summary || {};
    var cats = safeArray(ctx.categories).filter(function (c) { return safeNum(c.spent, 0) > 0; });
    var monthly = safeArray(ctx.monthlySeries);
    var risk = ctx.risk || { alerts: [], summary: {} };
    var recurring = analytics().getRecurringExpenses
      ? safeArray(analytics().getRecurringExpenses(ctx.state.transactions, ctx.monthKey))
      : [];

    if (cats.length > 0) {
      var top = cats[0];
      insights.push({
        tone: top.pctOfTotal >= 35 ? 'warning' : 'emerald',
        text: top.label + ' is your largest spending category at ' + fmtMoney(top.spent, currency) + ' (' + Math.round(safeNum(top.pctOfTotal, 0)) + '% of monthly expenses).'
      });
    }

    if (monthly.length >= 2) {
      var cur = monthly[monthly.length - 1];
      var prev = monthly[monthly.length - 2];
      var prevExp = safeNum(prev.expenses, 0);
      var curExp = safeNum(cur.expenses, 0);
      if (prevExp > 0) {
        var diffPct = Math.round(((curExp - prevExp) / prevExp) * 100);
        insights.push({
          tone: diffPct > 15 ? 'warning' : diffPct < -5 ? 'emerald' : 'info',
          text: 'Total expenses are ' + (diffPct >= 0 ? diffPct + '% higher' : Math.abs(diffPct) + '% lower') + ' than ' + prev.label + ' (' + fmtMoney(prevExp, currency) + ' → ' + fmtMoney(curExp, currency) + ').'
        });
      }
    }

    if (safeNum(sum.budgetTotal, 0) > 0 && safeNum(sum.projectedMonthEndSpend, 0) > 0) {
      var proj = safeNum(sum.projectedMonthEndSpend, 0);
      var bgt = safeNum(sum.budgetTotal, 0);
      if (proj > bgt) {
        insights.push({
          tone: 'danger',
          text: 'At your current daily burn rate (' + fmtMoney(sum.dailyAvgSpend, currency) + '/day), projected month-end spend (Estimate) is ' + fmtMoney(proj, currency) + ' — exceeding your budget by ' + fmtMoney(proj - bgt, currency) + '.'
        });
      } else {
        insights.push({
          tone: 'emerald',
          text: 'Projected month-end spend (Estimate) is ' + fmtMoney(proj, currency) + ', leaving roughly ' + fmtMoney(bgt - proj, currency) + ' under your monthly budget.'
        });
      }
    }

    if (recurring.length > 0) {
      var subSum = recurring.reduce(function (acc, r) {
        return acc + safeNum(r.estimatedMonthly != null ? r.estimatedMonthly : r.avgAmount, 0);
      }, 0);
      var flaggedCount = recurring.filter(function (r) { return !!r.flaggedRecurring; }).length;
      var autoCount = recurring.length - flaggedCount;
      var recText;
      if (flaggedCount > 0 && autoCount > 0) {
        recText = recurring.length + ' repeating payments detected totalling ~' + fmtMoney(subSum, currency) + '/month (' + flaggedCount + ' flagged subscription' + (flaggedCount === 1 ? '' : 's') + ' + ' + autoCount + ' auto-detected repeating expense' + (autoCount === 1 ? '' : 's') + ').';
      } else if (flaggedCount > 0) {
        recText = flaggedCount + ' flagged recurring subscription' + (flaggedCount === 1 ? '' : 's') + ' totalling ~' + fmtMoney(subSum, currency) + '/month.';
      } else {
        recText = autoCount + ' repeating expense' + (autoCount === 1 ? '' : 's') + ' auto-detected across months totalling ~' + fmtMoney(subSum, currency) + '/month.';
      }
      insights.push({
        tone: 'info',
        text: recText
      });
    }

    var activeAlerts = safeArray(risk.alerts).filter(function (a) {
      var dSet = getDismissedSet(ctx.state);
      return isActionableAlert(a) && !dSet[a.id];
    });
    if (activeAlerts.length > 0) {
      var topAlert = activeAlerts[0];
      insights.push({
        tone: topAlert.severity === 'critical' || topAlert.severity === 'high' ? 'danger' : 'warning',
        text: activeAlerts.length + ' active risk alert' + (activeAlerts.length === 1 ? '' : 's') + ' flagged — top priority: "' + topAlert.title + '".'
      });
    }

    return insights.slice(0, 5);
  }

  function renderAnalytics(container, ctx) {
    var state = ctx.state;
    var currency = state.currency || 'INR';
    var sum = ctx.summary || {};
    var cats = safeArray(ctx.categories);
    var monthly = safeArray(ctx.monthlySeries);
    var daily = ctx.dailySeries || {};
    var hasTx = safeArray(state.transactions).length > 0;

    var savingsRate = safeNum(sum.savingsRate, 0);
    var avgDaily = safeNum(sum.dailyAvgSpend, 0);
    var projSpend = safeNum(sum.projectedMonthEndSpend, 0);
    var burnRatio = safeNum(sum.budgetTotal, 0) > 0
      ? (projSpend / safeNum(sum.budgetTotal, 1)) * 100
      : (safeNum(sum.income, 0) > 0 ? (safeNum(sum.expenses, 0) / safeNum(sum.income, 1)) * 100 : 0);

    var breakdownRowsHtml = cats.filter(function (c) { return safeNum(c.spent, 0) > 0 || safeNum(c.budget, 0) > 0; }).map(function (c) {
      var meta = catMeta(c.id);
      var bgt = safeNum(c.budget, 0);
      var used = bgt > 0 ? Math.round((safeNum(c.spent, 0) / bgt) * 100) : 0;
      var statusBadge = bgt <= 0
        ? '<span class="badge badge-muted">No Cap</span>'
        : used >= 100
        ? '<span class="badge badge-critical">Over (' + used + '%)</span>'
        : used >= 80
        ? '<span class="badge badge-high">High (' + used + '%)</span>'
        : '<span class="badge badge-emerald">Healthy (' + used + '%)</span>';
      return (
        '<tr>' +
        '  <td><span class="row" style="gap:8px;align-items:center;"><span style="width:9px;height:9px;border-radius:999px;background:' + esc(meta.color) + ';display:inline-block;"></span><span style="color:var(--text-primary,#0f172a);font-weight:500;">' + esc(c.label || meta.label) + '</span></span></td>' +
        '  <td class="mono" style="text-align:right;">' + esc(safeNum(c.count, 0)) + '</td>' +
        '  <td class="mono" style="text-align:right;font-weight:600;color:var(--text-primary,#0f172a);">' + esc(fmtMoney(c.spent, currency)) + '</td>' +
        '  <td class="mono" style="text-align:right;">' + Math.round(safeNum(c.pctOfTotal, 0)) + '%</td>' +
        '  <td style="text-align:right;">' + statusBadge + '</td>' +
        '</tr>'
      );
    }).join('');

    var insights = buildAutomatedInsights(ctx);
    var insightsHtml = insights.length > 0
      ? insights.map(function (it) {
          var badgeCls = it.tone === 'danger' ? 'badge-critical' : it.tone === 'warning' ? 'badge-high' : it.tone === 'emerald' ? 'badge-emerald' : 'badge-low';
          return (
            '<div class="row" style="gap:10px;align-items:flex-start;padding:11px 14px;border-radius:14px;background:rgba(15,23,42,0.025);border:1px solid var(--border-subtle,rgba(15,23,42,0.06));">' +
            '  <span class="badge ' + badgeCls + '" style="flex-shrink:0;margin-top:2px;">Insight</span>' +
            '  <span style="font-size:0.9rem;color:var(--text-secondary,#334155);line-height:1.45;">' + esc(it.text) + '</span>' +
            '</div>'
          );
        }).join('')
      : '<p class="muted" style="margin:0;">Add transactions or load Demo Mode to generate live financial insights.</p>';

    var orbitHtml = ui().renderSpendingOrbit
      ? ui().renderSpendingOrbit(cats, safeNum(sum.expenses, 0), { currency: currency, idPrefix: 'analytics-orbit' })
      : (
        '<div class="card card-glass">' +
        '  <div class="card-header"><div><h3 class="card-title">Category Distribution</h3><p class="card-subtitle">Share of total monthly expenses</p></div></div>' +
        '  <div class="chart-box"><canvas id="chart-analytics-category"></canvas></div>' +
        '</div>'
      );

    container.innerHTML =
      '<div class="stack" style="gap:20px;">' +
      '  <div class="row-between" style="flex-wrap:wrap;gap:12px;">' +
      '    <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;font-size:0.88rem;color:var(--text-muted,#64748b);">' +
      '      <span>Insights for <strong style="color:var(--text-primary,#0f172a);">' + esc(utils().formatMonthLabel ? utils().formatMonthLabel(ctx.monthKey) : ctx.monthKey) + '</strong></span>' +
      estimateBadge('Projections are Estimates') +
      '    </div>' +
      '    <div class="row" style="gap:8px;flex-wrap:wrap;">' +
      '      <button type="button" class="btn btn-secondary btn-sm" id="btn-analytics-csv">' + icon('download', 14) + ' Export CSV</button>' +
      '      <button type="button" class="btn btn-primary btn-sm" id="btn-analytics-json">' + icon('download', 14) + ' Export JSON Backup</button>' +
      '    </div>' +
      '  </div>' +

      (!hasTx ? buildEmptyBanner(ctx, 'No Analytics Data Yet', 'Record income and expenses or load Demo Mode to unlock interactive trend charts and forecasts.') : '') +

      '  <div class="kpi-grid">' +
      '    <div class="kpi-card"><div class="kpi-label">Savings Rate</div><div class="kpi-value mono" style="color:' + (savingsRate >= 20 ? 'var(--emerald-700,#047857)' : savingsRate < 0 ? 'var(--rose-700,#be123c)' : 'var(--text-primary,#0f172a)') + ';">' + Math.round(savingsRate) + '%</div><div class="kpi-delta muted">Net saved of income</div></div>' +
      '    <div class="kpi-card"><div class="kpi-label">Avg Daily Spend</div><div class="kpi-value mono">' + esc(fmtMoney(avgDaily, currency)) + '</div><div class="kpi-delta muted">Over ' + esc(safeNum(sum.elapsedDays, 0)) + ' elapsed days</div></div>' +
      '    <div class="kpi-card"><div class="row-between" style="margin-bottom:4px;gap:6px;flex-wrap:wrap;"><span class="kpi-label" style="margin:0;">Projected Month-End</span>' + estimateBadge('Estimate') + '</div><div class="kpi-value mono">' + esc(fmtMoney(projSpend, currency)) + '</div><div class="kpi-delta muted">Budget: ' + esc(fmtMoney(sum.budgetTotal, currency)) + '</div></div>' +
      '    <div class="kpi-card"><div class="row-between" style="margin-bottom:4px;gap:6px;flex-wrap:wrap;"><span class="kpi-label" style="margin:0;">Burn Ratio</span>' + estimateBadge('Estimate') + '</div><div class="kpi-value mono" style="color:' + (burnRatio >= 100 ? 'var(--rose-700,#be123c)' : burnRatio >= 80 ? 'var(--amber-700,#b45309)' : 'var(--emerald-700,#047857)') + ';">' + Math.round(burnRatio) + '%</div><div class="kpi-delta muted">Projected vs budget cap</div></div>' +
      '  </div>' +

      '  <div class="card card-glass">' +
      '    <div class="card-header">' +
      '      <div><h3 class="card-title">Live Automated Insights</h3>' +
      '      <p class="card-subtitle">Plain-language takeaways derived strictly from your local data</p></div>' +
      '    </div>' +
      '    <div class="stack" style="gap:8px;">' + insightsHtml + '</div>' +
      '  </div>' +

      '  <div class="bento-split">' +
      '    <div>' + orbitHtml + '</div>' +
      '    <div class="card card-glass">' +
      '      <div class="card-header"><div><h3 class="card-title">Category Breakdown</h3><p class="card-subtitle">Detailed spend, share & budget status</p></div></div>' +
      (breakdownRowsHtml
        ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Category</th><th style="text-align:right;">Txns</th><th style="text-align:right;">Spent</th><th style="text-align:right;">% Share</th><th style="text-align:right;">Status</th></tr></thead><tbody>' + breakdownRowsHtml + '</tbody></table></div>'
        : '<div class="empty-state" style="padding:28px;"><p class="muted">No category expenses recorded for this month.</p></div>') +
      '    </div>' +
      '  </div>' +

      '  <div class="bento-pair">' +
      '    <div class="card card-glass">' +
      '      <div class="card-header"><div><h3 class="card-title">6-Month Income vs Expenses</h3><p class="card-subtitle">Monthly cashflow rhythm</p></div></div>' +
      '      <div class="chart-box"><canvas id="chart-analytics-monthly"></canvas></div>' +
      '    </div>' +
      '    <div class="card card-glass">' +
      '      <div class="card-header"><div><h3 class="card-title">Cumulative Daily Spend & Pace</h3><p class="card-subtitle">Actual vs ideal pace & projected trajectory ' + estimateBadge('Estimate') + '</p></div></div>' +
      '      <div class="chart-box"><canvas id="chart-analytics-daily"></canvas></div>' +
      '    </div>' +
      '  </div>' +

      '  <div class="bento-pair">' +
      '    <div class="card card-glass">' +
      '      <div class="card-header"><div><h3 class="card-title">Balance Exhaustion Forecast</h3><p class="card-subtitle">Projected remaining balance trajectory ' + estimateBadge('Estimate') + '</p></div></div>' +
      '      <div class="chart-box"><canvas id="chart-analytics-cashflow"></canvas></div>' +
      '    </div>' +
      '    <div class="card card-glass">' +
      '      <div class="card-header"><div><h3 class="card-title">Budget vs Actual by Category</h3><p class="card-subtitle">Compare spending caps against actual expenses</p></div></div>' +
      '      <div class="chart-box"><canvas id="chart-analytics-bva"></canvas></div>' +
      '    </div>' +
      '  </div>' +

      (ui().renderSpendingOrbit
        ? '  <div class="card card-glass">' +
          '    <div class="card-header"><div><h3 class="card-title">Category Expense Distribution</h3><p class="card-subtitle">Chart.js doughnut view of your monthly spending mix</p></div></div>' +
          '    <div class="chart-box"><canvas id="chart-analytics-category"></canvas></div>' +
          '  </div>'
        : '') +
      '</div>';

    if (ui().bindSpendingOrbit) {
      ui().bindSpendingOrbit(container, cats, function (catObj) {
        var cid = catObj && typeof catObj === 'object' ? catObj.id : catObj;
        if (cid && ctx.navigate) {
          ctx.navigate('transactions', {
            txFilters: { category: cid, type: 'expense' }
          });
        }
      });
    }

    if (charts().renderIncomeExpenseChart) charts().renderIncomeExpenseChart('chart-analytics-monthly', monthly);
    if (charts().renderDailyTrendChart) charts().renderDailyTrendChart('chart-analytics-daily', daily);
    if (charts().renderCashflowProjectionChart) charts().renderCashflowProjectionChart('chart-analytics-cashflow', sum, daily);
    if (charts().renderBudgetVsActualChart) charts().renderBudgetVsActualChart('chart-analytics-bva', cats);
    if (charts().renderCategoryDoughnut) charts().renderCategoryDoughnut('chart-analytics-category', cats);

    var csvBtn = container.querySelector('#btn-analytics-csv');
    if (csvBtn) {
      csvBtn.addEventListener('click', function () {
        if (window.SW.storage && window.SW.storage.exportTransactionsCSV && utils().downloadFile) {
          var csv = window.SW.storage.exportTransactionsCSV(state.transactions);
          var stamp = utils().todayIso ? utils().todayIso() : 'export';
          utils().downloadFile('spendwise-transactions-' + stamp + '.csv', csv, 'text/csv;charset=utf-8');
          if (ui().toast) ui().toast('Transactions exported to CSV', 'success');
        }
      });
    }
    var jsonBtn = container.querySelector('#btn-analytics-json');
    if (jsonBtn) {
      jsonBtn.addEventListener('click', function () {
        if (window.SW.storage && window.SW.storage.exportJSON && utils().downloadFile) {
          var json = window.SW.storage.exportJSON(state);
          var stamp = utils().todayIso ? utils().todayIso() : 'backup';
          utils().downloadFile('spendwise-backup-' + stamp + '.json', json, 'application/json;charset=utf-8');
          if (ui().toast) ui().toast('Full JSON backup downloaded', 'success');
        }
      });
    }

    bindEmptyActions(container, ctx);
  }

  window.SW.viewsInsights = {
    renderRiskCenter: renderRiskCenter,
    renderSimulator: renderSimulator,
    renderHeatmap: renderHeatmap,
    renderAnalytics: renderAnalytics
  };
})();
