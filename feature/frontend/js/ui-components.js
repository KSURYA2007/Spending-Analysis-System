/* SpendWise – Liquid Finance Reusable UI Components (window.SW.ui) */
(function (global) {
  'use strict';

  var SW = (global.SW = global.SW || {});

  function escapeHtml(value) {
    if (SW.utils && typeof SW.utils.escapeHtml === 'function') {
      return SW.utils.escapeHtml(value);
    }
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(amount, showSign) {
    if (SW.utils && typeof SW.utils.formatCurrency === 'function') {
      return SW.utils.formatCurrency(amount, 'INR', !!showSign);
    }
    var n = Number(amount) || 0;
    var sign = n < 0 ? '-' : showSign && n > 0 ? '+' : '';
    return sign + '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
  }

  function formatCompact(amount) {
    if (SW.utils && typeof SW.utils.formatCompact === 'function') {
      return SW.utils.formatCompact(amount);
    }
    var n = Number(amount) || 0;
    var abs = Math.abs(n);
    var sign = n < 0 ? '-' : '';
    if (abs >= 100000) return sign + '₹' + (abs / 100000).toFixed(1) + 'L';
    if (abs >= 1000) return sign + '₹' + (abs / 1000).toFixed(1) + 'k';
    return sign + '₹' + Math.round(abs);
  }

  /* Refined thin-line SVG icons (stroke-width="1.6") */
  var ICONS = {
    wallet:
      '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/>' +
      '<path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    trendingUp: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    trendingDown: '<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
    shield:
      '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>' +
      '<path d="m9 12 2 2 4-4"/>',
    alertTriangle:
      '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/>' +
      '<path d="M12 9v4"/><path d="M12 17h.01"/>',
    activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    sliders:
      '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/>' +
      '<line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/>' +
      '<line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/>' +
      '<line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    grid:
      '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/>' +
      '<rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
    barChart:
      '<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    edit:
      '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
    trash:
      '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>' +
      '<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    download:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    upload:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    sparkles:
      '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>' +
      '<path d="M20 3v4"/><path d="M22 5h-4"/>',
    refresh:
      '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>' +
      '<path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    calendar:
      '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    repeat:
      '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/>' +
      '<path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    eye:
      '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/>' +
      '<circle cx="12" cy="12" r="3"/>',
    eyeOff:
      '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/>' +
      '<path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/>' +
      '<path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/>' +
      '<path d="m2 2 20 20"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    target:
      '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    utensils:
      '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    car:
      '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/>' +
      '<circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    shoppingBag:
      '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    book:
      '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    film:
      '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
    receipt:
      '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M13 16H8"/>',
    heart:
      '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    briefcase:
      '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    tag:
      '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  };

  function resolveIconName(name) {
    if (!name) return 'info';
    if (ICONS[name]) return name;
    var key = String(name).toLowerCase();
    var aliases = {
      food: 'utensils',
      dining: 'utensils',
      travel: 'car',
      transport: 'car',
      shopping: 'shoppingBag',
      'shopping-bag': 'shoppingBag',
      education: 'book',
      entertainment: 'film',
      bills: 'receipt',
      utilities: 'receipt',
      health: 'heart',
      salary: 'briefcase',
      freelance: 'zap',
      allowance: 'wallet',
      investment: 'trendingUp',
      refund: 'refresh',
      other: 'tag',
      'bar-chart': 'barChart',
      'trending-up': 'trendingUp',
      'trending-down': 'trendingDown',
      'alert-triangle': 'alertTriangle',
      'arrow-up': 'arrowUp',
      'arrow-down': 'arrowDown',
      'eye-off': 'eyeOff',
      'chevron-right': 'chevronRight',
    };
    return aliases[key] || 'tag';
  }

  function icon(name, size) {
    var sz = Number(size) || 18;
    var key = resolveIconName(name);
    var body = ICONS[key] || '<circle cx="12" cy="12" r="5"/>';
    return (
      '<svg class="sw-icon" width="' +
      sz +
      '" height="' +
      sz +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      body +
      '</svg>'
    );
  }

  function estimateBadge(label) {
    return (
      '<span class="badge badge-estimate" title="Calculated estimate from local transaction data">' +
      icon('sparkles', 11) +
      ' ' +
      escapeHtml(label || 'Estimate') +
      '</span>'
    );
  }

  function deltaToneClass(tone) {
    switch (tone) {
      case 'positive':
      case 'emerald':
      case 'success':
      case 'healthy':
        return 'text-emerald';
      case 'negative':
      case 'danger':
      case 'critical':
        return 'text-danger';
      case 'warning':
      case 'medium':
      case 'high':
        return 'text-warning';
      case 'info':
      case 'low':
        return 'text-info';
      default:
        return 'muted';
    }
  }

  function renderKpiCard(opts) {
    var o = opts || {};
    var toneClass = deltaToneClass(o.deltaTone);
    var iconStyle = o.iconColor
      ? ' style="color:' +
        escapeHtml(o.iconColor) +
        ';background:' +
        escapeHtml(o.iconBg || 'rgba(16,185,129,0.10)') +
        '"'
      : '';
    return (
      '<article class="card kpi-card">' +
      '  <div class="row-between" style="align-items:flex-start;gap:10px;">' +
      '    <div class="kpi-label">' +
      escapeHtml(o.label || '') +
      (o.isEstimate ? ' ' + estimateBadge('Estimate') : '') +
      '</div>' +
      (o.icon ? '    <div class="kpi-icon"' + iconStyle + '>' + icon(o.icon, 17) + '</div>' : '') +
      '  </div>' +
      '  <div class="kpi-value tabular">' +
      escapeHtml(o.value != null ? o.value : '—') +
      '</div>' +
      (o.deltaText
        ? '  <div class="kpi-delta ' + toneClass + '">' + escapeHtml(o.deltaText) + '</div>'
        : '') +
      (o.subtext
        ? '  <div class="muted" style="font-size:12px;margin-top:4px;line-height:1.4;">' +
          o.subtext +
          '</div>'
        : '') +
      '</article>'
    );
  }

  /* =====================================================================
     SIGNATURE 1: SCULPTURAL FINANCIAL HEALTH GAUGE
     ===================================================================== */
  var gaugeSeq = 0;

  function getScoreTone(score) {
    if (score == null || !isFinite(score)) {
      return { start: '#94a3b8', end: '#cbd5e1', solid: '#64748b', bg: 'rgba(148,163,184,0.12)' };
    }
    if (score >= 75) {
      return { start: '#059669', end: '#7c3aed', solid: '#059669', bg: 'rgba(16,185,129,0.12)' };
    }
    if (score >= 55) {
      return { start: '#d97706', end: '#8b5cf6', solid: '#b45309', bg: 'rgba(245,158,11,0.12)' };
    }
    if (score >= 35) {
      return { start: '#d97706', end: '#e11d48', solid: '#c2410c', bg: 'rgba(249,115,22,0.12)' };
    }
    return { start: '#e11d48', end: '#be123c', solid: '#be123c', bg: 'rgba(225,29,72,0.12)' };
  }

  function renderHealthGauge(healthScore, size) {
    var sz = Number(size) || 168;
    var stroke = Math.max(9, Math.round(sz * 0.068));
    var radius = (sz - stroke) / 2 - 14;
    var circumference = 2 * Math.PI * radius;
    var center = sz / 2;

    var hasScore =
      healthScore &&
      healthScore.hasData !== false &&
      !healthScore.isEmpty &&
      typeof healthScore.score === 'number' &&
      isFinite(healthScore.score);
    var score = hasScore ? Math.max(0, Math.min(100, Math.round(healthScore.score))) : null;
    var tone = getScoreTone(score);
    var solidColor = hasScore ? tone.solid : '#64748b';
    var offset = hasScore ? circumference * (1 - score / 100) : circumference;
    var grade = hasScore && healthScore.grade ? String(healthScore.grade) : '—';
    var label = hasScore && healthScore.label ? String(healthScore.label) : 'Add data';

    gaugeSeq += 1;
    var uid = 'lfGauge' + gaugeSeq;
    var gradId = uid + 'Grad';
    var glowId = uid + 'Glow';

    // Delicate radial dial tick marks
    var ticks = '';
    var tickCount = 24;
    var innerTick = radius + stroke * 0.72;
    var outerTick = innerTick + 4.5;
    for (var i = 0; i < tickCount; i++) {
      var angle = (i / tickCount) * Math.PI * 2 - Math.PI / 2;
      var x1 = center + Math.cos(angle) * innerTick;
      var y1 = center + Math.sin(angle) * innerTick;
      var x2 = center + Math.cos(angle) * outerTick;
      var y2 = center + Math.sin(angle) * outerTick;
      var major = i % 6 === 0;
      ticks +=
        '<line x1="' +
        x1.toFixed(1) +
        '" y1="' +
        y1.toFixed(1) +
        '" x2="' +
        x2.toFixed(1) +
        '" y2="' +
        y2.toFixed(1) +
        '" stroke="rgba(15,23,42,' +
        (major ? '0.20' : '0.09') +
        ')" stroke-width="' +
        (major ? '1.4' : '1') +
        '" stroke-linecap="round" />';
    }

    return (
      '<div class="score-gauge" style="position:relative;width:' +
      sz +
      'px;height:' +
      sz +
      'px;margin:0 auto;display:flex;align-items:center;justify-content:center;">' +
      '  <svg width="' +
      sz +
      '" height="' +
      sz +
      '" viewBox="0 0 ' +
      sz +
      ' ' +
      sz +
      '" role="img" aria-label="Financial Health Score ' +
      (hasScore ? score + ' out of 100' : 'unavailable') +
      '">' +
      '    <defs>' +
      '      <linearGradient id="' +
      gradId +
      '" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '        <stop offset="0%" stop-color="' +
      tone.start +
      '" />' +
      '        <stop offset="100%" stop-color="' +
      tone.end +
      '" />' +
      '      </linearGradient>' +
      '      <filter id="' +
      glowId +
      '" x="-25%" y="-25%" width="150%" height="150%">' +
      '        <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="' +
      tone.start +
      '" flood-opacity="0.26" />' +
      '      </filter>' +
      '    </defs>' +
      '    <circle cx="' +
      center +
      '" cy="' +
      center +
      '" r="' +
      (radius + 11).toFixed(1) +
      '" fill="rgba(255,255,255,0.42)" stroke="rgba(15,23,42,0.05)" stroke-width="1" />' +
      ticks +
      '    <circle cx="' +
      center +
      '" cy="' +
      center +
      '" r="' +
      radius.toFixed(1) +
      '" fill="rgba(255,255,255,0.68)" stroke="rgba(15,23,42,0.07)" stroke-width="' +
      stroke +
      '"' +
      (hasScore ? '' : ' stroke-dasharray="4 6"') +
      ' />' +
      (hasScore
        ? '    <circle cx="' +
          center +
          '" cy="' +
          center +
          '" r="' +
          radius.toFixed(1) +
          '" fill="none" stroke="url(#' +
          gradId +
          ')" stroke-width="' +
          stroke +
          '" stroke-linecap="round" stroke-dasharray="' +
          circumference.toFixed(2) +
          '" stroke-dashoffset="' +
          offset.toFixed(2) +
          '" transform="rotate(-90 ' +
          center +
          ' ' +
          center +
          ')" filter="url(#' +
          glowId +
          ')" style="transition:stroke-dashoffset 0.8s cubic-bezier(0.22,1,0.36,1);" />'
        : '') +
      '  </svg>' +
      '  <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;pointer-events:none;padding:18px;">' +
      '    <div class="score-number tabular" style="font-size:' +
      Math.round(sz * 0.255) +
      'px;font-weight:700;line-height:0.95;letter-spacing:-0.04em;color:' +
      (hasScore ? '#0f172a' : '#94a3b8') +
      ';">' +
      (hasScore ? score : '--') +
      '</div>' +
      (hasScore
        ? '    <div class="score-grade-pill" style="margin-top:7px;padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:700;background:' +
          tone.bg +
          ';color:' +
          solidColor +
          ';">' +
          'Grade ' +
          escapeHtml(grade) +
          '</div>' +
          '    <div style="font-size:' +
          Math.max(10, Math.round(sz * 0.068)) +
          'px;font-weight:500;color:#64748b;margin-top:4px;max-width:' +
          Math.round(sz * 0.62) +
          'px;line-height:1.15;">' +
          escapeHtml(label) +
          '</div>'
        : '    <div style="font-size:11px;font-weight:600;color:#94a3b8;margin-top:6px;">Add data</div>') +
      '  </div>' +
      '</div>'
    );
  }

  /* =====================================================================
     SIGNATURE 2: LIQUID BALANCE HERO VESSEL
     ===================================================================== */
  var liquidSeq = 0;

  function renderLiquidBalance(opts) {
    var o = opts || {};
    var balance = Number(o.balance) || 0;
    var income = Math.max(0, Number(o.income) || 0);
    var expenses = Math.max(0, Number(o.expenses) || 0);
    var budgetTotal = Math.max(0, Number(o.budgetTotal) || 0);
    var budgetUsedPct =
      o.budgetUsedPct != null && isFinite(o.budgetUsedPct)
        ? Number(o.budgetUsedPct)
        : budgetTotal > 0
        ? Math.round((expenses / budgetTotal) * 1000) / 10
        : 0;
    var budgetUsedText =
      budgetTotal > 0 ? String(Math.round(budgetUsedPct * 10) / 10) + '%' : 'No budget';
    var daysLeft =
      o.daysUntilExhaustion != null && isFinite(o.daysUntilExhaustion)
        ? Math.max(0, Math.round(o.daysUntilExhaustion))
        : null;
    var isCurrentMonth = !!o.isCurrentMonth;
    var remainingDays = Number(o.remainingDays) || 0;
    var monthLabel = o.monthLabel || '';

    var denom = income > 0 ? income : budgetTotal > 0 ? budgetTotal : Math.max(expenses, 1);
    var liquidHeadroomPct = Math.max(0, Math.min(100, (balance / denom) * 100));
    // Keep the decorative wave visible without inflating the displayed headroom.
    var fillPct = Math.round(Math.max(10, Math.min(88, liquidHeadroomPct)));

    var isCritical = balance <= 0 && expenses > 0;
    var isCaution =
      !isCritical &&
      ((daysLeft !== null && isCurrentMonth && remainingDays > 0 && daysLeft < remainingDays) ||
        budgetUsedPct >= 80);

    var wave1 = isCritical
      ? 'rgba(244, 63, 94, 0.22)'
      : isCaution
      ? 'rgba(245, 158, 11, 0.20)'
      : 'rgba(16, 185, 129, 0.22)';
    var wave2 = isCritical
      ? 'rgba(225, 29, 72, 0.14)'
      : isCaution
      ? 'rgba(139, 92, 246, 0.14)'
      : 'rgba(139, 92, 246, 0.16)';
    var statusAccent = isCritical ? '#be123c' : isCaution ? '#b45309' : '#047857';
    var statusText = isCritical
      ? 'Balance depleted'
      : daysLeft !== null && daysLeft <= 30 && balance > 0
      ? '~' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's') + ' runway at current pace'
      : income > 0
      ? 'Savings rate ' + Math.round(((income - expenses) / income) * 100) + '%'
      : monthLabel || 'Current balance';

    liquidSeq += 1;
    var gId = 'lfWaveGrad' + liquidSeq;

    return (
      '<section class="liquid-vessel card-glass" aria-label="Liquid Balance">' +
      '  <div class="liquid-wave-stage" aria-hidden="true" style="height:' +
      fillPct +
      '%;">' +
      '    <svg class="liquid-wave" viewBox="0 0 1200 180" preserveAspectRatio="none" style="width:200%;height:100%;display:block;">' +
      '      <defs>' +
      '        <linearGradient id="' +
      gId +
      '" x1="0%" y1="0%" x2="100%" y2="0%">' +
      '          <stop offset="0%" stop-color="' +
      wave1 +
      '" />' +
      '          <stop offset="50%" stop-color="' +
      wave2 +
      '" />' +
      '          <stop offset="100%" stop-color="' +
      wave1 +
      '" />' +
      '        </linearGradient>' +
      '      </defs>' +
      '      <path d="M0,48 C150,92 300,8 450,48 C600,88 750,8 900,48 C1050,88 1150,24 1200,48 L1200,180 L0,180 Z" fill="url(#' +
      gId +
      ')" />' +
      '      <path d="M0,74 C180,32 340,112 540,68 C740,26 920,108 1200,64 L1200,180 L0,180 Z" fill="' +
      wave2 +
      '" />' +
      '    </svg>' +
      '  </div>' +
      '  <div class="liquid-content">' +
      '    <div class="row-between" style="gap:10px;flex-wrap:wrap;">' +
      '      <div class="row" style="gap:8px;flex-wrap:wrap;">' +
      '        <span class="mono" style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#64748b;font-weight:600;">Liquid Balance</span>' +
      (monthLabel
        ? '        <span class="badge badge-muted" style="font-size:11px;">' + escapeHtml(monthLabel) + '</span>'
        : '') +
      '      </div>' +
      (daysLeft !== null && daysLeft <= 30 && balance > 0 ? estimateBadge('Estimate') : '') +
      '    </div>' +
      '    <div style="margin:22px 0 10px;">' +
      '      <div class="liquid-balance-num tabular" style="color:' +
      (balance < 0 ? '#be123c' : '#0f172a') +
      ';">' +
      (balance < 0 ? '-' + formatMoney(Math.abs(balance)) : formatMoney(balance)) +
      '</div>' +
      '      <div style="margin-top:8px;font-size:13.5px;font-weight:500;color:' +
      statusAccent +
      ';display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
      icon(isCritical ? 'alertTriangle' : isCaution ? 'clock' : 'sparkles', 14) +
      '        <span>' +
      escapeHtml(statusText) +
      '</span>' +
      '      </div>' +
      '    </div>' +
      '    <div class="liquid-whispers">' +
      '      <div>' +
      '        <span class="muted mono" style="font-size:10px;letter-spacing:0.08em;text-transform:uppercase;display:block;">Income</span>' +
      '        <strong class="tabular text-emerald" style="font-size:15px;">' +
      formatMoney(income) +
      '</strong>' +
      '      </div>' +
      '      <div>' +
      '        <span class="muted mono" style="font-size:10px;letter-spacing:0.08em;text-transform:uppercase;display:block;">Expenses</span>' +
      '        <strong class="tabular" style="font-size:15px;color:#0f172a;">' +
      formatMoney(expenses) +
      '</strong>' +
      '      </div>' +
      '      <div>' +
      '        <span class="muted mono" style="font-size:10px;letter-spacing:0.08em;text-transform:uppercase;display:block;">Budget Used</span>' +
      '        <strong class="tabular ' +
      (budgetTotal <= 0
        ? 'muted'
        : budgetUsedPct >= 100
        ? 'text-danger'
        : budgetUsedPct >= 75
        ? 'text-warning'
        : 'text-emerald') +
      '" style="font-size:15px;">' +
      budgetUsedText +
      '</strong>' +
      '      </div>' +
      '      <div>' +
      '        <span class="muted mono" style="font-size:10px;letter-spacing:0.08em;text-transform:uppercase;display:block;">Liquid Headroom</span>' +
      '        <strong class="tabular" style="font-size:15px;color:#6d28d9;">' +
      Math.round(liquidHeadroomPct) +
      '%</strong>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</section>'
    );
  }

  /* =====================================================================
     SIGNATURE 3: SPENDING ORBIT (INTERACTIVE CIRCULAR CATEGORY ORBS)
     ===================================================================== */
  var ORBIT_SLOTS = [
    { angle: -65, radius: 34 },
    { angle: 12, radius: 36 },
    { angle: 105, radius: 33 },
    { angle: 192, radius: 36 },
    { angle: -132, radius: 39 },
    { angle: 58, radius: 41 },
    { angle: 148, radius: 41 },
    { angle: -22, radius: 42 },
  ];

  var ORBIT_COLORS = [
    '#10b981',
    '#8b5cf6',
    '#14b8a6',
    '#f59e0b',
    '#f43f5e',
    '#6366f1',
    '#0ea5e9',
    '#64748b',
  ];

  function renderSpendingOrbit(categories, totalExpenses, options) {
    var o = options || {};
    var idPrefix = escapeHtml(o.idPrefix || 'orbit');
    var list = (Array.isArray(categories) ? categories : [])
      .filter(function (c) {
        return (Number(c.spent) || 0) > 0;
      })
      .slice(0, 8);
    var total =
      totalExpenses != null && isFinite(totalExpenses)
        ? Number(totalExpenses)
        : list.reduce(function (s, c) {
            return s + (Number(c.spent) || 0);
          }, 0);

    if (list.length === 0 || total <= 0) {
      return (
        '<div class="orbit-card" data-orbit-root="' +
        idPrefix +
        '">' +
        '  <div class="orbit-stage" style="position:relative;height:280px;display:flex;align-items:center;justify-content:center;">' +
        '    <div class="orbit-ring" style="width:150px;height:150px;"></div>' +
        '    <div class="orbit-ring" style="width:236px;height:236px;"></div>' +
        '    <div class="orbit-center">' +
        '      <span class="mono muted" style="font-size:9.5px;letter-spacing:0.1em;text-transform:uppercase;">Orbit</span>' +
        '      <strong style="font-size:16px;color:#64748b;">₹0</strong>' +
        '    </div>' +
        '  </div>' +
        '  <div class="orbit-detail muted" style="text-align:center;font-size:13px;">Add expenses to see categories float in your Spending Orbit.</div>' +
        '</div>'
      );
    }

    var maxSpent = Math.max.apply(
      null,
      list.map(function (c) {
        return Number(c.spent) || 0;
      })
    );
    var first = list[0];
    var firstPct = total > 0 ? Math.round(((Number(first.spent) || 0) / total) * 100) : 0;

    var orbsHtml = list
      .map(function (cat, idx) {
        var slot = ORBIT_SLOTS[idx % ORBIT_SLOTS.length];
        var rad = (slot.angle * Math.PI) / 180;
        var x = 50 + Math.cos(rad) * slot.radius;
        var y = 50 + Math.sin(rad) * (slot.radius * 0.94);
        var ratio = maxSpent > 0 ? (Number(cat.spent) || 0) / maxSpent : 0.5;
        var sz = Math.round(44 + ratio * 28);
        var pct = total > 0 ? Math.round(((Number(cat.spent) || 0) / total) * 100) : 0;
        var color = cat.color || ORBIT_COLORS[idx % ORBIT_COLORS.length];
        return (
          '<button type="button" class="orbit-orb' +
          (idx === 0 ? ' active' : '') +
          '" data-orbit-cat="' +
          escapeHtml(cat.id) +
          '" title="' +
          escapeHtml(cat.label) +
          ': ' +
          escapeHtml(formatMoney(cat.spent)) +
          ' (' +
          pct +
          '%)" style="left:' +
          x.toFixed(1) +
          '%;top:' +
          y.toFixed(1) +
          '%;width:' +
          sz +
          'px;height:' +
          sz +
          'px;--orb-color:' +
          escapeHtml(color) +
          ';background:radial-gradient(circle at 30% 25%, rgba(255,255,255,0.88), ' +
          escapeHtml(color) +
          '28 65%, ' +
          escapeHtml(color) +
          '42);border-color:' +
          escapeHtml(color) +
          '55;color:#0f172a;">' +
          '  <span style="display:inline-flex;color:' +
          escapeHtml(color) +
          ';">' +
          icon(cat.icon || cat.id, sz >= 58 ? 17 : 14) +
          '</span>' +
          '  <span class="orbit-orb-pct tabular">' +
          pct +
          '%</span>' +
          '</button>'
        );
      })
      .join('');

    var legendHtml = list
      .map(function (cat, idx) {
        var color = cat.color || ORBIT_COLORS[idx % ORBIT_COLORS.length];
        return (
          '<button type="button" class="chip' +
          (idx === 0 ? ' active' : '') +
          '" data-orbit-cat="' +
          escapeHtml(cat.id) +
          '" style="font-size:11.5px;padding:4px 10px;">' +
          '<span style="width:7px;height:7px;border-radius:999px;background:' +
          escapeHtml(color) +
          ';display:inline-block;"></span>' +
          '<span>' +
          escapeHtml(cat.label) +
          '</span>' +
          '</button>'
        );
      })
      .join('');

    return (
      '<div class="orbit-card" data-orbit-root="' +
      idPrefix +
      '">' +
      '  <div class="orbit-stage" style="position:relative;height:290px;">' +
      '    <div class="orbit-ring" style="width:144px;height:144px;"></div>' +
      '    <div class="orbit-ring" style="width:228px;height:228px;"></div>' +
      '    <div class="orbit-ring" style="width:292px;height:292px;opacity:0.45;"></div>' +
      '    <div class="orbit-center">' +
      '      <span class="mono muted" style="font-size:9px;letter-spacing:0.1em;text-transform:uppercase;">Total Spent</span>' +
      '      <strong class="tabular" style="font-size:17px;color:#0f172a;letter-spacing:-0.02em;">' +
      formatCompact(total) +
      '</strong>' +
      '      <span class="muted" style="font-size:10px;">' +
      list.length +
      ' categories</span>' +
      '    </div>' +
      orbsHtml +
      '  </div>' +
      '  <div class="orbit-detail" data-orbit-detail>' +
      '    <div class="row-between" style="gap:10px;flex-wrap:wrap;">' +
      '      <div class="row" style="gap:10px;">' +
      '        <span style="width:32px;height:32px;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;background:' +
      escapeHtml((first.color || '#10b981') + '1f') +
      ';color:' +
      escapeHtml(first.color || '#10b981') +
      ';">' +
      icon(first.icon || first.id, 16) +
      '</span>' +
      '        <div>' +
      '          <div style="font-size:13.5px;font-weight:700;color:#0f172a;">' +
      escapeHtml(first.label) +
      '</div>' +
      '          <div class="muted" style="font-size:11.5px;">' +
      firstPct +
      '% of spending' +
      (first.count ? ' · ' + first.count + ' transaction' + (first.count === 1 ? '' : 's') : '') +
      '</div>' +
      '        </div>' +
      '      </div>' +
      '      <div style="text-align:right;">' +
      '        <div class="tabular" style="font-size:16px;font-weight:700;color:#0f172a;">' +
      formatMoney(first.spent) +
      '</div>' +
      (first.budget > 0
        ? '        <div class="muted tabular" style="font-size:11px;">of ' + formatMoney(first.budget) + ' cap</div>'
        : '') +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="orbit-legend">' +
      legendHtml +
      '  </div>' +
      '</div>'
    );
  }

  function bindSpendingOrbit(container, categories, onSelectCategory) {
    if (!container) return;
    var root = container.querySelector('[data-orbit-root]') || container;
    var detailEl = root.querySelector('[data-orbit-detail]');
    if (!detailEl) return;

    var list = (Array.isArray(categories) ? categories : []).filter(function (c) {
      return (Number(c.spent) || 0) > 0;
    });
    var total = list.reduce(function (s, c) {
      return s + (Number(c.spent) || 0);
    }, 0);
    var byId = {};
    list.forEach(function (c) {
      byId[c.id] = c;
    });

    function showCat(catId) {
      var cat = byId[catId];
      if (!cat) return;
      root.querySelectorAll('[data-orbit-cat]').forEach(function (el) {
        el.classList.toggle('active', el.getAttribute('data-orbit-cat') === catId);
      });
      var pct = total > 0 ? Math.round(((Number(cat.spent) || 0) / total) * 100) : 0;
      var color = cat.color || '#10b981';
      detailEl.innerHTML =
        '<div class="row-between" style="gap:10px;flex-wrap:wrap;">' +
        '  <div class="row" style="gap:10px;">' +
        '    <span style="width:32px;height:32px;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;background:' +
        escapeHtml(color + '1f') +
        ';color:' +
        escapeHtml(color) +
        ';">' +
        icon(cat.icon || cat.id, 16) +
        '</span>' +
        '    <div>' +
        '      <div style="font-size:13.5px;font-weight:700;color:#0f172a;">' +
        escapeHtml(cat.label) +
        '</div>' +
        '      <div class="muted" style="font-size:11.5px;">' +
        pct +
        '% of spending' +
        (cat.count ? ' · ' + cat.count + ' transaction' + (cat.count === 1 ? '' : 's') : '') +
        '</div>' +
        '    </div>' +
        '  </div>' +
        '  <div style="text-align:right;">' +
        '    <div class="tabular" style="font-size:16px;font-weight:700;color:#0f172a;">' +
        formatMoney(cat.spent) +
        '</div>' +
        (cat.budget > 0
          ? '    <div class="muted tabular" style="font-size:11px;">of ' + formatMoney(cat.budget) + ' cap</div>'
          : '') +
        '  </div>' +
        '</div>';
    }

    root.querySelectorAll('[data-orbit-cat]').forEach(function (el) {
      el.addEventListener('mouseenter', function () {
        showCat(el.getAttribute('data-orbit-cat'));
      });
      el.addEventListener('focus', function () {
        showCat(el.getAttribute('data-orbit-cat'));
      });
      el.addEventListener('click', function () {
        var cid = el.getAttribute('data-orbit-cat');
        showCat(cid);
        if (typeof onSelectCategory === 'function' && byId[cid]) {
          onSelectCategory(byId[cid]);
        }
      });
    });
  }

  /* =====================================================================
     SIGNATURE 4: RISK PULSE (INTERACTIVE CONCENTRIC RISK OBSERVATORY)
     ===================================================================== */
  var PULSE_SLOTS = [
    { angle: -42, radius: 34 },
    { angle: 18, radius: 36 },
    { angle: 82, radius: 35 },
    { angle: 146, radius: 36 },
    { angle: 210, radius: 35 },
    { angle: -102, radius: 37 },
    { angle: 118, radius: 41 },
    { angle: -12, radius: 42 },
  ];

  function sevMeta(sev) {
    switch (sev) {
      case 'critical':
        return { color: '#e11d48', ink: '#be123c', bg: 'rgba(225,29,72,0.14)', label: 'Critical', size: 42 };
      case 'high':
        return { color: '#d97706', ink: '#b45309', bg: 'rgba(217,119,6,0.14)', label: 'High', size: 37 };
      case 'medium':
        return { color: '#7c3aed', ink: '#6d28d9', bg: 'rgba(124,58,237,0.14)', label: 'Medium', size: 33 };
      case 'low':
        return { color: '#0d9488', ink: '#0f766e', bg: 'rgba(20,184,166,0.14)', label: 'Low', size: 29 };
      default:
        return { color: '#059669', ink: '#047857', bg: 'rgba(16,185,129,0.14)', label: 'Clear', size: 29 };
    }
  }

  function renderRiskPulseDetailInner(alert, compact) {
    if (!alert) {
      return (
        '<div class="row" style="gap:10px;align-items:center;">' +
        '  <span style="color:#059669;display:inline-flex;">' +
        icon('shield', 20) +
        '</span>' +
        '  <div>' +
        '    <div style="font-weight:700;color:#0f172a;font-size:13.5px;">All Quiet</div>' +
        '    <div class="muted" style="font-size:12px;">No actionable financial risks detected for this period.</div>' +
        '  </div>' +
        '</div>'
      );
    }
    var m = sevMeta(alert.severity);
    var firstEv = Array.isArray(alert.evidence) && alert.evidence[0] ? alert.evidence[0] : null;
    return (
      '<div class="row-between" style="gap:8px;flex-wrap:wrap;margin-bottom:6px;">' +
      '  <div class="row" style="gap:6px;flex-wrap:wrap;">' +
      '    <span class="badge ' +
      severityBadgeClass(alert.severity) +
      '">' +
      escapeHtml(m.label) +
      '</span>' +
      (alert.ruleLabel ? '<span class="badge badge-muted">' + escapeHtml(alert.ruleLabel) + '</span>' : '') +
      (alert.isEstimate ? estimateBadge('Estimate') : '') +
      '  </div>' +
      (firstEv
        ? '<span class="mono tabular" style="font-size:11px;color:#334155;font-weight:600;">' +
          escapeHtml(firstEv.label) +
          ': ' +
          escapeHtml(firstEv.value) +
          '</span>'
        : '') +
      '</div>' +
      '<div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:4px;line-height:1.3;">' +
      escapeHtml(alert.title || 'Risk Alert') +
      '</div>' +
      (alert.reason
        ? '<div style="font-size:12.5px;color:#334155;line-height:1.45;">' +
          '<strong style="color:#0f172a;">Why:</strong> ' +
          escapeHtml(alert.reason) +
          '</div>'
        : '') +
      (!compact && alert.suggestion
        ? '<div style="font-size:12px;color:#047857;margin-top:6px;line-height:1.4;">' +
          '<strong>Next step:</strong> ' +
          escapeHtml(alert.suggestion) +
          '</div>'
        : '') +
      '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px;">' +
      '  <button type="button" class="btn btn-secondary btn-sm" data-pulse-action="view-tx" data-alert-id="' +
      escapeHtml(alert.id || '') +
      '" data-category="' +
      escapeHtml(alert.category || '') +
      '" data-tx-ids="' +
      escapeHtml(Array.isArray(alert.txIds) ? alert.txIds.join(',') : '') +
      '">' +
      icon('eye', 13) +
      ' View Transactions</button>' +
      (!compact
        ? '  <button type="button" class="btn btn-ghost btn-sm" data-pulse-action="dismiss" data-alert-id="' +
          escapeHtml(alert.id || '') +
          '">' +
          icon('eyeOff', 13) +
          ' Dismiss</button>'
        : '  <button type="button" class="btn btn-ghost btn-sm" data-pulse-action="open-risks">' +
          'Explore Risk Center ' +
          icon('chevronRight', 13) +
          '</button>') +
      '</div>'
    );
  }

  function renderRiskPulse(risk, options) {
    var o = options || {};
    var compact = !!o.compact;
    var idPrefix = escapeHtml(o.idPrefix || 'pulse');
    var allAlerts = risk && Array.isArray(risk.alerts) ? risk.alerts : [];
    var actionable = allAlerts
      .filter(function (a) {
        return a && a.ruleId !== 'info' && a.severity !== 'info' && !a.dismissed;
      })
      .slice(0, 8);

    var critCount = actionable.filter(function (a) { return a.severity === 'critical'; }).length;
    var highCount = actionable.filter(function (a) { return a.severity === 'high'; }).length;
    var coreStatus = critCount > 0 ? 'Critical' : highCount > 0 ? 'Elevated' : actionable.length > 0 ? 'Watch' : 'Clear';
    var coreColor = critCount > 0 ? '#e11d48' : highCount > 0 ? '#d97706' : actionable.length > 0 ? '#7c3aed' : '#059669';
    var selected = actionable[0] || null;

    var nodesHtml = actionable
      .map(function (alert, idx) {
        var slot = PULSE_SLOTS[idx % PULSE_SLOTS.length];
        var rad = (slot.angle * Math.PI) / 180;
        var x = 50 + Math.cos(rad) * slot.radius;
        var y = 50 + Math.sin(rad) * (slot.radius * 0.92);
        var m = sevMeta(alert.severity);
        return (
          '<button type="button" class="risk-node' +
          (idx === 0 ? ' active' : '') +
          '" data-pulse-node="' +
          escapeHtml(alert.id || String(idx)) +
          '" title="' +
          escapeHtml(m.label + ': ' + (alert.title || '')) +
          '" aria-label="' +
          escapeHtml(m.label + ' risk: ' + (alert.title || '')) +
          '" style="left:' +
          x.toFixed(1) +
          '%;top:' +
          y.toFixed(1) +
          '%;width:' +
          m.size +
          'px;height:' +
          m.size +
          'px;--node-color:' +
          m.color +
          ';background:radial-gradient(circle at 30% 25%, rgba(255,255,255,0.92), ' +
          m.color +
          '2c 70%, ' +
          m.color +
          '48);border-color:' +
          m.color +
          '66;color:' +
          m.ink +
          ';">' +
          icon(alert.severity === 'critical' || alert.severity === 'high' ? 'alertTriangle' : 'activity', m.size >= 36 ? 16 : 13) +
          '</button>'
        );
      })
      .join('');

    return (
      '<div class="risk-pulse-card" data-pulse-root="' +
      idPrefix +
      '">' +
      '  <div class="risk-pulse-stage" style="position:relative;height:' +
      (compact ? '250px' : '290px') +
      ';">' +
      '    <div class="risk-pulse-rings" aria-hidden="true">' +
      '      <span class="pulse-ring" style="--ring-color:' +
      coreColor +
      ';"></span>' +
      '      <span class="pulse-ring" style="--ring-color:' +
      coreColor +
      ';animation-delay:0.9s;"></span>' +
      '      <span class="pulse-ring" style="--ring-color:' +
      coreColor +
      ';animation-delay:1.8s;"></span>' +
      '    </div>' +
      '    <div class="risk-pulse-core" style="--core-color:' +
      coreColor +
      ';">' +
      '      <span class="mono" style="font-size:9px;letter-spacing:0.12em;text-transform:uppercase;color:' +
      coreColor +
      ';font-weight:700;">' +
      coreStatus +
      '</span>' +
      '      <strong class="tabular" style="font-size:24px;line-height:1;color:#0f172a;">' +
      actionable.length +
      '</strong>' +
      '      <span class="muted" style="font-size:9.5px;">' +
      (actionable.length === 1 ? 'signal' : 'signals') +
      '</span>' +
      '    </div>' +
      nodesHtml +
      '  </div>' +
      '  <div class="risk-pulse-detail" data-pulse-detail>' +
      renderRiskPulseDetailInner(selected, compact) +
      '  </div>' +
      '</div>'
    );
  }

  function bindRiskPulse(container, alerts, callbacks) {
    if (!container) return;
    var root = container.querySelector('[data-pulse-root]') || container;
    var detailEl = root.querySelector('[data-pulse-detail]');
    var cb = callbacks || {};
    var compact = !!cb.compact;
    var list = (Array.isArray(alerts) ? alerts : []).filter(function (a) {
      return a && a.ruleId !== 'info' && a.severity !== 'info' && !a.dismissed;
    });
    var byId = {};
    list.forEach(function (a, i) {
      byId[a.id || String(i)] = a;
    });

    function wireDetailActions() {
      if (!detailEl) return;
      detailEl.querySelectorAll('[data-pulse-action]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var action = btn.getAttribute('data-pulse-action');
          var aid = btn.getAttribute('data-alert-id');
          var alert = byId[aid] || null;
          if (action === 'view-tx' && typeof cb.onViewTx === 'function') {
            cb.onViewTx(alert, {
              category: btn.getAttribute('data-category') || '',
              txIds: (btn.getAttribute('data-tx-ids') || '')
                .split(',')
                .filter(Boolean),
            });
          } else if (action === 'dismiss' && typeof cb.onDismiss === 'function') {
            cb.onDismiss(aid, alert);
          } else if (action === 'open-risks' && typeof cb.onNavigate === 'function') {
            cb.onNavigate('risks');
          }
        });
      });
    }

    function selectNode(aid, notify) {
      var alert = byId[aid];
      if (!alert || !detailEl) return;
      root.querySelectorAll('[data-pulse-node]').forEach(function (n) {
        n.classList.toggle('active', n.getAttribute('data-pulse-node') === aid);
      });
      detailEl.innerHTML = renderRiskPulseDetailInner(alert, compact);
      wireDetailActions();
      if (notify && typeof cb.onSelectAlert === 'function') {
        cb.onSelectAlert(alert);
      }
    }

    wireDetailActions();

    root.querySelectorAll('[data-pulse-node]').forEach(function (node) {
      node.addEventListener('mouseenter', function () {
        selectNode(node.getAttribute('data-pulse-node'), false);
      });
      node.addEventListener('focus', function () {
        selectNode(node.getAttribute('data-pulse-node'), false);
      });
      node.addEventListener('click', function () {
        selectNode(node.getAttribute('data-pulse-node'), true);
      });
    });
  }

  /* =====================================================================
     RISK CARDS, BUDGET ROWS & EMPTY STATES (Pearl-White Luxury Styling)
     ===================================================================== */
  function severityBadgeClass(sev) {
    switch (sev) {
      case 'critical':
        return 'badge-critical';
      case 'high':
        return 'badge-high';
      case 'medium':
        return 'badge-medium';
      case 'low':
        return 'badge-low';
      default:
        return 'badge-emerald';
    }
  }

  function severityLabel(sev) {
    switch (sev) {
      case 'critical':
        return 'Critical';
      case 'high':
        return 'High';
      case 'medium':
        return 'Medium';
      case 'low':
        return 'Low';
      default:
        return 'Info';
    }
  }

  function renderRiskCard(alert, options) {
    if (!alert) return '';
    var opts = options || {};
    var compact = !!opts.compact;
    var showActions = opts.showActions !== false;
    var isDismissed = !!opts.isDismissed;
    var sev = alert.severity || 'info';
    var riskClass = 'risk-' + sev;
    var evidence = Array.isArray(alert.evidence) ? alert.evidence : [];
    var txIdsAttr = Array.isArray(alert.txIds) ? escapeHtml(alert.txIds.join(',')) : '';
    var catAttr = alert.category ? escapeHtml(alert.category) : '';

    var html =
      '<article class="risk-card ' +
      escapeHtml(riskClass) +
      '" data-alert-id="' +
      escapeHtml(alert.id || '') +
      '">' +
      '  <div class="row-between" style="gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
      '    <div class="row" style="gap:6px;flex-wrap:wrap;">' +
      '      <span class="badge ' +
      severityBadgeClass(sev) +
      '">' +
      escapeHtml(severityLabel(sev)) +
      '</span>' +
      (alert.ruleLabel
        ? '      <span class="badge badge-muted">' + escapeHtml(alert.ruleLabel) + '</span>'
        : '') +
      (alert.isEstimate ? '      ' + estimateBadge('Estimate') : '') +
      '    </div>' +
      (isDismissed ? '    <span class="badge badge-muted">Dismissed</span>' : '') +
      '  </div>' +
      '  <h4 style="margin:0 0 6px;font-size:' +
      (compact ? '14px' : '15.5px') +
      ';font-weight:700;color:#0f172a;line-height:1.35;">' +
      escapeHtml(alert.title || 'Risk Alert') +
      '</h4>';

    if (!compact && alert.description) {
      html +=
        '  <p class="muted" style="margin:0 0 10px;font-size:13px;line-height:1.5;">' +
        escapeHtml(alert.description) +
        '</p>';
    }

    if (alert.reason) {
      html +=
        '  <div style="margin:8px 0 10px;padding:10px 13px;border-radius:14px;background:rgba(15,23,42,0.032);border:1px solid rgba(15,23,42,0.06);font-size:12.5px;line-height:1.48;color:#334155;">' +
        '    <div class="mono" style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;font-weight:600;margin-bottom:3px;">Why this triggered</div>' +
        escapeHtml(alert.reason) +
        '  </div>';
    }

    if (evidence.length > 0 && !compact) {
      html +=
        '  <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px;">' +
        evidence
          .map(function (ev) {
            return (
              '<span class="chip" style="cursor:default;font-size:11.5px;padding:4px 10px;">' +
              '<span class="muted">' +
              escapeHtml(ev.label || '') +
              ':</span> ' +
              '<strong class="tabular" style="color:#0f172a;">' +
              escapeHtml(ev.value != null ? ev.value : '') +
              '</strong>' +
              '</span>'
            );
          })
          .join('') +
        '  </div>';
    }

    if (alert.suggestion) {
      html +=
        '  <div style="font-size:12.5px;color:#334155;display:flex;gap:7px;align-items:flex-start;margin-top:6px;line-height:1.45;">' +
        '    <span class="text-emerald" style="flex-shrink:0;margin-top:2px;">' +
        icon('sparkles', 13) +
        '</span>' +
        '    <span><strong style="color:#0f172a;">Suggestion:</strong> ' +
        escapeHtml(alert.suggestion) +
        '</span>' +
        '  </div>';
    }

    if (showActions && !compact) {
      html +=
        '  <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid rgba(15,23,42,0.06);">' +
        '    <button type="button" class="btn btn-secondary btn-sm" data-risk-action="view-tx" data-alert-id="' +
        escapeHtml(alert.id || '') +
        '" data-category="' +
        catAttr +
        '" data-tx-ids="' +
        txIdsAttr +
        '">' +
        icon('eye', 14) +
        ' View Transactions</button>' +
        '    <button type="button" class="btn btn-ghost btn-sm" data-risk-action="adjust-budget" data-alert-id="' +
        escapeHtml(alert.id || '') +
        '" data-category="' +
        catAttr +
        '">' +
        icon('target', 14) +
        ' Adjust Budget</button>' +
        (isDismissed
          ? '    <button type="button" class="btn btn-ghost btn-sm text-emerald" data-risk-action="restore-alert" data-alert-id="' +
            escapeHtml(alert.id || '') +
            '">' +
            icon('refresh', 14) +
            ' Restore</button>'
          : '    <button type="button" class="btn btn-ghost btn-sm muted" data-risk-action="dismiss-alert" data-alert-id="' +
            escapeHtml(alert.id || '') +
            '">' +
            icon('eyeOff', 14) +
            ' Dismiss</button>') +
        '  </div>';
    }

    html += '</article>';
    return html;
  }

  function getProgressColor(pct, overZeroBudget) {
    if (overZeroBudget || pct >= 100) return 'linear-gradient(90deg, #f43f5e, #e11d48)';
    if (pct >= 75) return 'linear-gradient(90deg, #f59e0b, #d97706)';
    return 'linear-gradient(90deg, #10b981, #7c3aed)';
  }

  function renderBudgetRow(opts) {
    var o = opts || {};
    var spent = Math.max(0, Number(o.spent) || 0);
    var budget = Math.max(0, Number(o.budget) || 0);
    var hasBudget = budget > 0;
    var rawPct = hasBudget ? (spent / budget) * 100 : spent > 0 ? 100 : 0;
    var barWidth = Math.min(100, Math.max(0, rawPct));
    var color = o.color || '#10b981';
    var fillBg = getProgressColor(rawPct, !hasBudget && spent > 0);
    var remaining = budget - spent;
    var statusLabel = !hasBudget
      ? spent > 0
        ? 'Unbudgeted'
        : 'Not set'
      : rawPct >= 100
      ? 'Over by ' + formatMoney(spent - budget)
      : Math.round(rawPct) + '% used';
    var badgeClass =
      !hasBudget && spent === 0
        ? 'badge-muted'
        : rawPct >= 100 || (!hasBudget && spent > 0)
        ? 'badge-critical'
        : rawPct >= 75
        ? 'badge-medium'
        : 'badge-emerald';

    var rowId = escapeHtml(o.id || '');
    var remText = !hasBudget
      ? spent > 0
        ? 'Set a limit'
        : '—'
      : remaining >= 0
      ? formatMoney(remaining) + ' left'
      : formatMoney(Math.abs(remaining)) + ' over';

    return (
      '<div class="budget-row" data-budget-row="' +
      rowId +
      '" data-budget-spent="' +
      spent +
      '" style="padding:14px 0;border-bottom:1px solid rgba(15,23,42,0.06);">' +
      '  <div class="row-between" style="gap:10px;flex-wrap:wrap;margin-bottom:9px;">' +
      '    <div class="row" style="gap:10px;min-width:0;">' +
      '      <span style="width:34px;height:34px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;background:' +
      escapeHtml(color) +
      '1a;color:' +
      escapeHtml(color) +
      ';">' +
      icon(o.icon || o.id || 'tag', 16) +
      '</span>' +
      '      <div style="min-width:0;">' +
      '        <div style="font-weight:600;color:#0f172a;font-size:14px;">' +
      escapeHtml(o.label || o.id || 'Category') +
      '</div>' +
      '        <div class="muted tabular" style="font-size:12px;">' +
      'Spent <strong style="color:#0f172a;">' +
      formatMoney(spent) +
      '</strong>' +
      (hasBudget ? ' of ' + formatMoney(budget) : '') +
      (o.count ? ' · ' + o.count + ' tx' : '') +
      '</div>' +
      '      </div>' +
      '    </div>' +
      '    <div class="row" style="gap:8px;align-items:center;">' +
      (o.editable
        ? '      <label class="row" style="gap:5px;font-size:12px;color:#64748b;">' +
          '        <span>₹</span>' +
          '        <input type="number" class="form-control budget-cat-input tabular" data-category-id="' +
          rowId +
          '" min="0" step="100" value="' +
          Math.round(budget) +
          '" aria-label="Budget for ' +
          escapeHtml(o.label || o.id || '') +
          '" style="width:108px;padding:6px 10px;font-size:13px;" />' +
          '      </label>'
        : '') +
      '      <span class="badge budget-row-badge ' +
      badgeClass +
      ' tabular">' +
      escapeHtml(statusLabel) +
      '</span>' +
      '    </div>' +
      '  </div>' +
      '  <div class="progress-track" style="height:6px;">' +
      '    <div class="progress-fill" style="width:' +
      barWidth.toFixed(1) +
      '%;background:' +
      fillBg +
      ';"></div>' +
      '  </div>' +
      '  <div class="row-between" style="margin-top:6px;font-size:11.5px;">' +
      '    <span class="muted tabular budget-row-pct">' +
      (hasBudget ? Math.round(rawPct) + '% utilised' : spent > 0 ? 'No budget allocated' : '0% utilised') +
      '</span>' +
      '    <span class="tabular budget-row-remaining ' +
      (remaining < 0 ? 'text-danger' : 'muted') +
      '">' +
      escapeHtml(remText) +
      '</span>' +
      '  </div>' +
      '</div>'
    );
  }

  function renderEmptyState(opts) {
    var o = opts || {};
    var pAttrs = o.primaryId ? ' id="' + escapeHtml(o.primaryId) + '"' : '';
    var sAttrs = o.secondaryId ? ' id="' + escapeHtml(o.secondaryId) + '"' : '';
    return (
      '<div class="empty-state card card-glass" style="text-align:center;padding:44px 28px;">' +
      '  <div style="width:62px;height:62px;border-radius:20px;margin:0 auto 16px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,rgba(16,185,129,0.14),rgba(139,92,246,0.14));border:1px solid rgba(16,185,129,0.22);color:#059669;">' +
      icon(o.icon || 'wallet', 26) +
      '  </div>' +
      '  <h3 style="margin:0 0 8px;font-size:21px;font-weight:700;color:#0f172a;letter-spacing:-0.02em;">' +
      escapeHtml(o.title || 'Nothing here yet') +
      '</h3>' +
      '  <p class="muted" style="max-width:450px;margin:0 auto 22px;font-size:14px;line-height:1.58;">' +
      escapeHtml(o.description || '') +
      '</p>' +
      '  <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap;">' +
      (o.primaryLabel
        ? '    <button type="button" class="btn btn-primary"' +
          pAttrs +
          (o.primaryAction ? ' data-empty-action="' + escapeHtml(o.primaryAction) + '"' : '') +
          '>' +
          escapeHtml(o.primaryLabel) +
          '</button>'
        : '') +
      (o.secondaryLabel
        ? '    <button type="button" class="btn btn-secondary"' +
          sAttrs +
          (o.secondaryAction ? ' data-empty-action="' + escapeHtml(o.secondaryAction) + '"' : '') +
          '>' +
          escapeHtml(o.secondaryLabel) +
          '</button>'
        : '') +
      '  </div>' +
      '</div>'
    );
  }

  /* ---- Modal System (Pearl-Glass, respects CSS var(--z-modal) below --z-toast) ---- */
  var activeModalState = null;

  function ensureModalRoot() {
    var root = document.getElementById('modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'modal-root';
      document.body.appendChild(root);
    }
    return root;
  }

  function closeModal(reason) {
    if (!activeModalState) {
      var r = document.getElementById('modal-root');
      if (r) r.innerHTML = '';
      return;
    }
    var st = activeModalState;
    activeModalState = null;
    if (st.keyHandler) {
      document.removeEventListener('keydown', st.keyHandler);
    }
    var root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    document.body.style.overflow = st.prevOverflow || '';
    if (typeof st.onClose === 'function') {
      try {
        st.onClose(reason || 'close');
      } catch (err) {
        console.error('Modal onClose error:', err);
      }
    }
    if (st.prevFocus && typeof st.prevFocus.focus === 'function') {
      try {
        st.prevFocus.focus();
      } catch (_) {
        /* ignore */
      }
    }
  }

  function openModal(opts) {
    var o = opts || {};
    if (activeModalState) closeModal('replace');

    var root = ensureModalRoot();
    var sizeMax = o.size === 'sm' ? '430px' : o.size === 'lg' ? '720px' : '560px';
    var prevFocus = document.activeElement;
    var prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    root.innerHTML =
      '<div class="modal-backdrop" role="presentation" style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;">' +
      '  <div class="modal-dialog card-glass" role="dialog" aria-modal="true" aria-labelledby="sw-modal-title" style="width:100%;max-width:' +
      sizeMax +
      ';max-height:calc(100vh - 32px);display:flex;flex-direction:column;overflow:hidden;">' +
      '    <div class="modal-header">' +
      '      <div>' +
      '        <h3 id="sw-modal-title" style="margin:0;font-size:18px;font-weight:700;color:#0f172a;letter-spacing:-0.015em;">' +
      escapeHtml(o.title || '') +
      '</h3>' +
      (o.subtitle
        ? '        <p class="muted" style="margin:3px 0 0;font-size:12.5px;">' +
          escapeHtml(o.subtitle) +
          '</p>'
        : '') +
      '      </div>' +
      '      <button type="button" class="btn btn-ghost btn-icon" data-modal-close aria-label="Close modal">' +
      icon('x', 18) +
      '</button>' +
      '    </div>' +
      '    <div class="modal-body" style="overflow-y:auto;">' +
      (o.bodyHtml || '') +
      '</div>' +
      (o.footerHtml
        ? '    <div class="modal-footer">' + o.footerHtml + '</div>'
        : '') +
      '  </div>' +
      '</div>';

    var backdrop = root.querySelector('.modal-backdrop');
    var dialog = root.querySelector('.modal-dialog');

    var keyHandler = function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal('escape');
      }
    };
    document.addEventListener('keydown', keyHandler);

    activeModalState = {
      keyHandler: keyHandler,
      onClose: o.onClose,
      prevFocus: prevFocus,
      prevOverflow: prevOverflow,
    };

    if (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop && o.closeOnBackdrop !== false) {
          closeModal('backdrop');
        }
      });
    }

    var closeBtns = root.querySelectorAll('[data-modal-close]');
    for (var i = 0; i < closeBtns.length; i++) {
      closeBtns[i].addEventListener('click', function () {
        closeModal('button');
      });
    }

    if (typeof o.onMount === 'function' && dialog) {
      o.onMount(dialog, closeModal);
    }

    if (dialog) {
      var firstField = dialog.querySelector(
        '.modal-body input:not([type="hidden"]):not([disabled]), .modal-body select:not([disabled]), .modal-body textarea:not([disabled])'
      );
      if (firstField && typeof firstField.focus === 'function') {
        setTimeout(function () {
          try {
            firstField.focus();
          } catch (_) {
            /* ignore */
          }
        }, 20);
      }
    }

    return dialog;
  }

  function confirmDialog(opts) {
    var o = opts || {};
    return new Promise(function (resolve) {
      var settled = false;
      function finish(val) {
        if (settled) return;
        settled = true;
        resolve(!!val);
      }

      openModal({
        title: o.title || 'Confirm Action',
        size: 'sm',
        bodyHtml:
          '<p style="margin:0;color:#334155;font-size:14px;line-height:1.6;">' +
          escapeHtml(o.message || 'Are you sure you want to continue?') +
          '</p>',
        footerHtml:
          '<button type="button" class="btn btn-secondary" data-confirm-cancel>' +
          escapeHtml(o.cancelLabel || 'Cancel') +
          '</button>' +
          '<button type="button" class="btn ' +
          (o.danger ? 'btn-danger' : 'btn-primary') +
          '" data-confirm-ok>' +
          escapeHtml(o.confirmLabel || 'Confirm') +
          '</button>',
        onMount: function (dialog) {
          var okBtn = dialog.querySelector('[data-confirm-ok]');
          var cancelBtn = dialog.querySelector('[data-confirm-cancel]');
          if (okBtn) {
            okBtn.addEventListener('click', function () {
              finish(true);
              closeModal('confirm');
            });
          }
          if (cancelBtn) {
            cancelBtn.addEventListener('click', function () {
              finish(false);
              closeModal('cancel');
            });
          }
        },
        onClose: function () {
          finish(false);
        },
      });
    });
  }

  /* ---- Toast Notifications (Floating Pearl Pills) ---- */
  function ensureToastRoot() {
    var root = document.getElementById('toast-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'toast-root';
      root.className = 'toast-stack';
      root.setAttribute('aria-live', 'polite');
      document.body.appendChild(root);
    }
    return root;
  }

  function toast(message, type, duration) {
    var root = ensureToastRoot();
    var kind = type || 'info';
    var dur = typeof duration === 'number' ? duration : 3200;
    var iconName =
      kind === 'success'
        ? 'check'
        : kind === 'error'
        ? 'alertTriangle'
        : kind === 'warning'
        ? 'alertTriangle'
        : 'info';
    var accentColor =
      kind === 'success'
        ? '#059669'
        : kind === 'error'
        ? '#e11d48'
        : kind === 'warning'
        ? '#d97706'
        : '#7c3aed';

    var el = document.createElement('div');
    el.className = 'toast toast-' + kind;
    el.setAttribute('role', 'status');
    el.style.borderLeftColor = accentColor;
    el.innerHTML =
      '<span style="color:' +
      accentColor +
      ';display:inline-flex;flex-shrink:0;">' +
      icon(iconName, 16) +
      '</span>' +
      '<span style="flex:1;font-size:13px;line-height:1.4;color:#0f172a;font-weight:500;">' +
      escapeHtml(message) +
      '</span>' +
      '<button type="button" class="btn btn-ghost btn-icon" style="padding:2px;width:24px;height:24px;" aria-label="Dismiss notification">' +
      icon('x', 13) +
      '</button>';

    function removeToast() {
      if (el.dataset.removing) return;
      el.dataset.removing = '1';
      el.style.opacity = '0';
      el.style.transform = 'translateX(16px)';
      el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 220);
    }

    var btn = el.querySelector('button');
    if (btn) btn.addEventListener('click', removeToast);
    el.addEventListener('click', removeToast);

    root.appendChild(el);

    if (dur > 0) {
      setTimeout(removeToast, dur);
    }
    return el;
  }

  SW.ui = {
    icon: icon,
    escapeHtml: escapeHtml,
    estimateBadge: estimateBadge,
    renderKpiCard: renderKpiCard,
    renderHealthGauge: renderHealthGauge,
    renderLiquidBalance: renderLiquidBalance,
    renderSpendingOrbit: renderSpendingOrbit,
    bindSpendingOrbit: bindSpendingOrbit,
    renderRiskPulse: renderRiskPulse,
    bindRiskPulse: bindRiskPulse,
    renderRiskCard: renderRiskCard,
    renderBudgetRow: renderBudgetRow,
    renderEmptyState: renderEmptyState,
    openModal: openModal,
    closeModal: closeModal,
    confirmDialog: confirmDialog,
    toast: toast,
  };
})(window);
