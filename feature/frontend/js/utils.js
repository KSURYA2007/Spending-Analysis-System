/**
 * SpendWise — Shared Formatting, Date & Safety Utilities
 * Classic IIFE module attached to window.SW.utils
 */
(function (root) {
  'use strict';

  var SW = (root.SW = root.SW || {});

  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_FULL = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  function safeNum(val, fallback) {
    var fb = typeof fallback === 'number' && isFinite(fallback) ? fallback : 0;
    var n = Number(val);
    return isFinite(n) ? n : fb;
  }

  function clamp(val, min, max) {
    var n = safeNum(val, min);
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function round(val, decimals) {
    var n = safeNum(val, 0);
    var d = typeof decimals === 'number' && decimals > 0 ? Math.min(8, Math.floor(decimals)) : 0;
    var factor = Math.pow(10, d);
    return Math.round((n + Number.EPSILON) * factor) / factor;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function parseIsoDateLocal(isoDate) {
    if (isoDate instanceof Date && !isNaN(isoDate.getTime())) {
      return new Date(isoDate.getFullYear(), isoDate.getMonth(), isoDate.getDate());
    }
    var s = String(isoDate || '').trim();
    var m = s.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
    if (m) {
      var y = parseInt(m[1], 10);
      var mo = parseInt(m[2], 10);
      var day = m[3] ? parseInt(m[3], 10) : 1;
      if (mo >= 1 && mo <= 12 && day >= 1 && day <= 31) {
        return new Date(y, mo - 1, day);
      }
    }
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    }
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function formatIsoLocal(dateObj) {
    return dateObj.getFullYear() + '-' + pad2(dateObj.getMonth() + 1) + '-' + pad2(dateObj.getDate());
  }

  function todayIso() {
    var now = new Date();
    return formatIsoLocal(now);
  }

  function monthKey(dateOrIso) {
    if (typeof dateOrIso === 'string' && /^\d{4}-\d{2}$/.test(dateOrIso.trim())) {
      return dateOrIso.trim();
    }
    var d = dateOrIso ? parseIsoDateLocal(dateOrIso) : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  function formatMonthLabel(mk) {
    var s = monthKey(mk);
    var parts = s.split('-');
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    return (MONTHS_FULL[m - 1] || MONTHS_FULL[0]) + ' ' + y;
  }

  function formatShortMonthLabel(mk) {
    var s = monthKey(mk);
    var parts = s.split('-');
    var y = String(parts[0]).slice(-2);
    var m = parseInt(parts[1], 10);
    return (MONTHS_SHORT[m - 1] || MONTHS_SHORT[0]) + " '" + y;
  }

  function prevMonthKey(mk, offset) {
    var off = typeof offset === 'number' && isFinite(offset) ? offset : 1;
    var s = monthKey(mk);
    var parts = s.split('-');
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var d = new Date(y, m - 1 - off, 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  function daysInMonth(mk) {
    var s = monthKey(mk);
    var parts = s.split('-');
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    return new Date(y, m, 0).getDate();
  }

  function isCurrentMonth(mk) {
    return monthKey(mk) === monthKey(new Date());
  }

  function getElapsedDays(mk) {
    var key = monthKey(mk);
    var dim = daysInMonth(key);
    var nowKey = monthKey(new Date());
    if (key < nowKey) return dim;
    if (key > nowKey) return 0;
    return clamp(new Date().getDate(), 1, dim);
  }

  function getRemainingDays(mk) {
    var dim = daysInMonth(mk);
    var elapsed = getElapsedDays(mk);
    return Math.max(0, dim - elapsed);
  }

  function formatDate(isoDate) {
    if (!isoDate) return '—';
    var d = parseIsoDateLocal(isoDate);
    return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()] + ' ' + d.getFullYear();
  }

  function formatShortDate(isoDate) {
    if (!isoDate) return '—';
    var d = parseIsoDateLocal(isoDate);
    return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()];
  }

  var currencyFormatters = {};
  function getCurrencyFormatter(currency) {
    var code = (currency || 'INR').toUpperCase();
    if (!currencyFormatters[code]) {
      try {
        currencyFormatters[code] = new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: code,
          maximumFractionDigits: 0
        });
      } catch (e) {
        currencyFormatters[code] = new Intl.NumberFormat('en-IN', {
          maximumFractionDigits: 0
        });
      }
    }
    return currencyFormatters[code];
  }

  function formatCurrency(amount, currency, showSign) {
    var code = (currency || 'INR').toUpperCase();
    var num = safeNum(amount, 0);
    var rounded = Math.round(num);
    if (Object.is(rounded, -0)) rounded = 0;

    var absVal = Math.abs(rounded);
    var formatted;
    try {
      formatted = getCurrencyFormatter(code).format(absVal);
      // Fallback symbol safety if Intl lacks currency symbol
      if (code === 'INR' && formatted.indexOf('₹') === -1) {
        formatted = '₹' + formatted;
      }
    } catch (e) {
      formatted = (code === 'INR' ? '₹' : code + ' ') + absVal.toLocaleString('en-IN');
    }

    if (rounded < 0) return '-' + formatted;
    if (showSign && rounded > 0) return '+' + formatted;
    return formatted;
  }

  function formatCompact(amount) {
    var num = safeNum(amount, 0);
    var sign = num < 0 ? '-' : '';
    var abs = Math.abs(num);
    if (abs >= 10000000) {
      return sign + '₹' + round(abs / 10000000, 1) + 'Cr';
    }
    if (abs >= 100000) {
      return sign + '₹' + round(abs / 100000, 1) + 'L';
    }
    if (abs >= 1000) {
      var k = round(abs / 1000, 1);
      var kStr = k % 1 === 0 ? String(k.toFixed(0)) : String(k);
      return sign + '₹' + kStr + 'k';
    }
    return sign + '₹' + Math.round(abs);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var uidCounter = 0;
  function uid(prefix) {
    uidCounter += 1;
    var p = prefix || 'tx';
    return p + '-' + Date.now().toString(36) + '-' + uidCounter.toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function debounce(fn, wait) {
    var timer = null;
    var ms = typeof wait === 'number' ? wait : 200;
    return function debounced() {
      var ctx = this;
      var args = arguments;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(ctx, args);
      }, ms);
    };
  }

  function csvEscape(val) {
    var s = val === null || val === undefined ? '' : String(val);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function downloadFile(filename, content, mimeType) {
    if (typeof document === 'undefined' || typeof Blob === 'undefined') return false;
    var blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
    return true;
  }

  SW.utils = {
    safeNum: safeNum,
    clamp: clamp,
    round: round,
    parseIsoDateLocal: parseIsoDateLocal,
    formatIsoLocal: formatIsoLocal,
    todayIso: todayIso,
    monthKey: monthKey,
    formatMonthLabel: formatMonthLabel,
    formatShortMonthLabel: formatShortMonthLabel,
    prevMonthKey: prevMonthKey,
    daysInMonth: daysInMonth,
    isCurrentMonth: isCurrentMonth,
    getElapsedDays: getElapsedDays,
    getRemainingDays: getRemainingDays,
    formatDate: formatDate,
    formatShortDate: formatShortDate,
    formatCurrency: formatCurrency,
    formatCompact: formatCompact,
    escapeHtml: escapeHtml,
    uid: uid,
    debounce: debounce,
    csvEscape: csvEscape,
    downloadFile: downloadFile
  };
})(typeof window !== 'undefined' ? window : globalThis);
