/**
 * SpendWise — LocalStorage Persistence, Demo Backup & Import/Export
 * Classic IIFE module attached to window.SW.storage
 */
(function (root) {
  'use strict';

  var SW = (root.SW = root.SW || {});
  var constants = SW.constants;
  var utils = SW.utils;

  var STORAGE_KEY = constants.STORAGE_KEY || 'spendwise_data_v1';
  var BACKUP_KEY = constants.BACKUP_KEY || 'spendwise_user_backup_v1';
  var DATA_VERSION = constants.DATA_VERSION || 1;
  var remoteEnabled = false;
  var remoteMonth = '';
  var pendingRemoteState = null;
  var remoteTimer = null;
  var remoteQueue = Promise.resolve();

  function hasStorage() {
    try {
      return typeof localStorage !== 'undefined' && localStorage !== null;
    } catch (e) {
      return false;
    }
  }

  function readRaw(key) {
    if (!hasStorage()) return null;
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function writeRaw(key, value) {
    if (!hasStorage()) return false;
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  function removeRaw(key) {
    if (!hasStorage()) return false;
    try {
      localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  }

  function defaultBudgetsCopy() {
    return {
      total: constants.DEFAULT_BUDGETS.total,
      categories: Object.assign({}, constants.DEFAULT_BUDGETS.categories)
    };
  }

  function createEmptyUserState() {
    return {
      version: DATA_VERSION,
      mode: 'user',
      currency: 'INR',
      budgets: defaultBudgetsCopy(),
      transactions: [],
      dismissedAlertIds: []
    };
  }

  function normalizeBudgets(raw) {
    var base = defaultBudgetsCopy();
    if (!raw || typeof raw !== 'object') return base;

    var total = utils.safeNum(raw.total, base.total);
    base.total = total >= 0 ? utils.round(total, 0) : base.total;

    var cats = raw.categories && typeof raw.categories === 'object' ? raw.categories : {};
    var i;
    for (i = 0; i < constants.EXPENSE_CATEGORIES.length; i++) {
      var id = constants.EXPENSE_CATEGORIES[i].id;
      if (Object.prototype.hasOwnProperty.call(cats, id)) {
        var val = utils.safeNum(cats[id], base.categories[id]);
        base.categories[id] = val >= 0 ? utils.round(val, 0) : 0;
      }
    }
    return base;
  }

  function isValidDateString(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var parts = s.split('-');
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var d = parseInt(parts[2], 10);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    var check = new Date(y, m - 1, d);
    return check.getFullYear() === y && check.getMonth() === m - 1 && check.getDate() === d;
  }

  function normalizeTransaction(tx) {
    if (!tx || typeof tx !== 'object') return null;
    var type = tx.type === 'income' ? 'income' : tx.type === 'expense' ? 'expense' : null;
    var amount = utils.safeNum(tx.amount, NaN);
    if (!type || !isFinite(amount) || amount <= 0) return null;

    var validMap = type === 'income' ? constants.INCOME_CATEGORY_MAP : constants.EXPENSE_CATEGORY_MAP;
    var category = typeof tx.category === 'string' && validMap[tx.category] ? tx.category : 'other';
    var title = typeof tx.title === 'string' ? tx.title.trim() : '';
    if (!title) title = (validMap[category] && validMap[category].label) || (type === 'income' ? 'Income' : 'Expense');

    var date = isValidDateString(tx.date) ? tx.date : utils.todayIso();
    var note = typeof tx.note === 'string' ? tx.note.trim() : '';

    return {
      id: typeof tx.id === 'string' && tx.id.trim() ? tx.id.trim() : utils.uid('tx'),
      type: type,
      amount: utils.round(amount, 2),
      category: category,
      title: title,
      date: date,
      note: note,
      recurring: Boolean(tx.recurring)
    };
  }

  function sortTransactions(list) {
    return list.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      if (a.id !== b.id) return a.id < b.id ? 1 : -1;
      return 0;
    });
  }

  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object') return createEmptyUserState();

    var mode = raw.mode === 'demo' ? 'demo' : 'user';
    var currency = typeof raw.currency === 'string' && raw.currency.trim() ? raw.currency.trim().toUpperCase() : 'INR';
    var budgets = normalizeBudgets(raw.budgets);

    var txs = [];
    if (Array.isArray(raw.transactions)) {
      var seenIds = {};
      for (var i = 0; i < raw.transactions.length; i++) {
        var norm = normalizeTransaction(raw.transactions[i]);
        if (norm) {
          if (seenIds[norm.id]) norm.id = utils.uid('tx');
          seenIds[norm.id] = true;
          txs.push(norm);
        }
      }
    }

    var dismissed = [];
    if (Array.isArray(raw.dismissedAlertIds)) {
      var seenAlert = {};
      for (var j = 0; j < raw.dismissedAlertIds.length; j++) {
        var aid = raw.dismissedAlertIds[j];
        if (typeof aid === 'string' && aid && !seenAlert[aid]) {
          seenAlert[aid] = true;
          dismissed.push(aid);
        }
      }
    }

    return {
      version: DATA_VERSION,
      mode: mode,
      currency: currency,
      budgets: budgets,
      transactions: sortTransactions(txs),
      dismissedAlertIds: dismissed
    };
  }

  function load() {
    var rawStr = readRaw(STORAGE_KEY);
    if (!rawStr) {
      var empty = createEmptyUserState();
      writeRaw(STORAGE_KEY, JSON.stringify(empty));
      return empty;
    }
    try {
      var parsed = JSON.parse(rawStr);
      return normalizeState(parsed);
    } catch (e) {
      var fallback = createEmptyUserState();
      writeRaw(STORAGE_KEY, JSON.stringify(fallback));
      return fallback;
    }
  }

  function save(state) {
    var normalized = normalizeState(state);
    writeRaw(STORAGE_KEY, JSON.stringify(normalized));
    if (remoteEnabled && normalized.mode !== 'demo') {
      scheduleRemoteSave(normalized);
    }
    return normalized;
  }

  function scheduleRemoteSave(state) {
    pendingRemoteState = state;
    if (remoteTimer) clearTimeout(remoteTimer);
    remoteTimer = setTimeout(function () {
      flushRemote();
    }, 250);
  }

  function flushRemote() {
    if (remoteTimer) {
      clearTimeout(remoteTimer);
      remoteTimer = null;
    }
    if (!pendingRemoteState || !remoteEnabled || !SW.api) return remoteQueue;
    var state = pendingRemoteState;
    pendingRemoteState = null;
    var payload = {
      month: remoteMonth,
      currency: state.currency,
      transactions: state.transactions,
      budgets: state.budgets
    };
    remoteQueue = remoteQueue.catch(function () {}).then(function () {
      return SW.api.request('/state', { method: 'PUT', body: payload });
    }).catch(function (error) {
      console.error('[SpendWise] Database sync failed:', error);
      if (SW.ui && SW.ui.toast) {
        SW.ui.toast('Could not save to the server: ' + error.message, 'error', 5000);
      }
    });
    return remoteQueue;
  }

  async function connect(month) {
    if (!SW.api || !SW.api.getToken()) {
      remoteEnabled = false;
      return load();
    }
    await flushRemote();
    remoteEnabled = false;
    var result = await SW.api.request('/state?month=' + encodeURIComponent(month));
    remoteMonth = month;
    remoteEnabled = true;
    var connected = normalizeState({
      version: DATA_VERSION,
      mode: 'user',
      currency: result.currency || 'INR',
      budgets: result.budgets,
      transactions: result.transactions,
      dismissedAlertIds: []
    });
    writeRaw(STORAGE_KEY, JSON.stringify(connected));
    return connected;
  }

  async function disconnect() {
    await flushRemote();
    remoteEnabled = false;
    remoteMonth = '';
  }

  function clearCache() {
    removeRaw(STORAGE_KEY);
    removeRaw(BACKUP_KEY);
    pendingRemoteState = null;
  }

  function loadDemo(refMonth) {
    var current = load();
    if (current.mode === 'user') {
      writeRaw(BACKUP_KEY, JSON.stringify(current));
    }
    var demo = normalizeState(constants.createDemoData(refMonth));
    writeRaw(STORAGE_KEY, JSON.stringify(demo));
    return demo;
  }

  function exitDemo() {
    var backupStr = readRaw(BACKUP_KEY);
    var restored = createEmptyUserState();
    if (backupStr) {
      try {
        var parsed = JSON.parse(backupStr);
        restored = normalizeState(parsed);
        restored.mode = 'user';
      } catch (e) {
        restored = createEmptyUserState();
      }
      removeRaw(BACKUP_KEY);
    }
    writeRaw(STORAGE_KEY, JSON.stringify(restored));
    return restored;
  }

  function resetAll() {
    removeRaw(BACKUP_KEY);
    var fresh = createEmptyUserState();
    writeRaw(STORAGE_KEY, JSON.stringify(fresh));
    if (remoteEnabled) scheduleRemoteSave(fresh);
    return fresh;
  }

  function upsertTransaction(state, tx) {
    if (!tx || typeof tx !== 'object') {
      throw new Error('Invalid transaction payload.');
    }
    if (tx.type !== 'income' && tx.type !== 'expense') {
      throw new Error('Transaction type must be income or expense.');
    }
    var amount = Number(tx.amount);
    if (!isFinite(amount) || amount <= 0) {
      throw new Error('Transaction amount must be a positive number.');
    }
    var title = typeof tx.title === 'string' ? tx.title.trim() : '';
    if (!title) {
      throw new Error('Transaction title is required.');
    }
    var date = tx.date && isValidDateString(tx.date) ? tx.date : utils.todayIso();
    var validMap = tx.type === 'income' ? constants.INCOME_CATEGORY_MAP : constants.EXPENSE_CATEGORY_MAP;
    var category = typeof tx.category === 'string' && validMap[tx.category] ? tx.category : 'other';

    var clean = {
      id: typeof tx.id === 'string' && tx.id.trim() ? tx.id.trim() : utils.uid('tx'),
      type: tx.type,
      amount: utils.round(amount, 2),
      category: category,
      title: title,
      date: date,
      note: typeof tx.note === 'string' ? tx.note.trim() : '',
      recurring: Boolean(tx.recurring)
    };

    var base = normalizeState(state);
    var exists = false;
    var nextTxs = base.transactions.map(function (item) {
      if (item.id === clean.id) {
        exists = true;
        return clean;
      }
      return item;
    });
    if (!exists) {
      nextTxs.push(clean);
    }

    var nextState = Object.assign({}, base, {
      transactions: sortTransactions(nextTxs)
    });
    return save(nextState);
  }

  function deleteTransaction(state, id) {
    var base = normalizeState(state);
    var nextTxs = base.transactions.filter(function (item) {
      return item.id !== id;
    });
    var nextState = Object.assign({}, base, {
      transactions: nextTxs
    });
    return save(nextState);
  }

  function updateBudgets(state, budgets) {
    var base = normalizeState(state);
    var merged = {
      total: budgets && budgets.total !== undefined ? budgets.total : base.budgets.total,
      categories: Object.assign({}, base.budgets.categories, (budgets && budgets.categories) || {})
    };
    var nextState = Object.assign({}, base, {
      budgets: normalizeBudgets(merged)
    });
    return save(nextState);
  }

  function dismissAlert(state, alertId) {
    var base = normalizeState(state);
    if (!alertId || typeof alertId !== 'string') return base;
    var ids = base.dismissedAlertIds.slice();
    if (ids.indexOf(alertId) === -1) {
      ids.push(alertId);
    }
    var nextState = Object.assign({}, base, {
      dismissedAlertIds: ids
    });
    return save(nextState);
  }

  function restoreAlerts(state) {
    var base = normalizeState(state);
    var nextState = Object.assign({}, base, {
      dismissedAlertIds: []
    });
    return save(nextState);
  }

  function exportJSON(state) {
    return JSON.stringify(normalizeState(state), null, 2);
  }

  function importJSON(jsonString) {
    if (typeof jsonString !== 'string' || !jsonString.trim()) {
      return { ok: false, error: 'Backup file is empty.' };
    }
    var parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (e) {
      return { ok: false, error: 'Invalid JSON syntax. Please select a valid SpendWise backup file.' };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Invalid backup format: expected a JSON object.' };
    }
    if (!Array.isArray(parsed.transactions)) {
      return { ok: false, error: 'Invalid backup format: missing "transactions" array.' };
    }

    var validatedTxs = [];
    var seenIds = {};
    for (var i = 0; i < parsed.transactions.length; i++) {
      var raw = parsed.transactions[i];
      if (!raw || typeof raw !== 'object') {
        return { ok: false, error: 'Invalid transaction entry at index ' + i + '.' };
      }
      if (raw.type !== 'income' && raw.type !== 'expense') {
        return { ok: false, error: 'Transaction #' + (i + 1) + ' has invalid type (expected "income" or "expense").' };
      }
      var amt = Number(raw.amount);
      if (!isFinite(amt) || amt <= 0) {
        return { ok: false, error: 'Transaction #' + (i + 1) + ' has invalid amount (must be > 0).' };
      }
      if (!isValidDateString(raw.date)) {
        return { ok: false, error: 'Transaction #' + (i + 1) + ' has invalid date (expected YYYY-MM-DD).' };
      }
      var norm = normalizeTransaction(raw);
      if (!norm) {
        return { ok: false, error: 'Transaction #' + (i + 1) + ' could not be normalized.' };
      }
      if (seenIds[norm.id]) norm.id = utils.uid('tx');
      seenIds[norm.id] = true;
      validatedTxs.push(norm);
    }

    if (parsed.budgets !== undefined) {
      if (!parsed.budgets || typeof parsed.budgets !== 'object' || Array.isArray(parsed.budgets)) {
        return { ok: false, error: 'Invalid "budgets" object in backup file.' };
      }
      if (parsed.budgets.total !== undefined && (!isFinite(Number(parsed.budgets.total)) || Number(parsed.budgets.total) < 0)) {
        return { ok: false, error: 'Invalid total budget value in backup file.' };
      }
    }

    var importedState = normalizeState({
      version: DATA_VERSION,
      mode: 'user',
      currency: parsed.currency || 'INR',
      budgets: parsed.budgets,
      transactions: validatedTxs,
      dismissedAlertIds: Array.isArray(parsed.dismissedAlertIds) ? parsed.dismissedAlertIds : []
    });

    return { ok: true, state: importedState };
  }

  function exportTransactionsCSV(transactions) {
    var list = Array.isArray(transactions) ? transactions : [];
    var header = ['ID', 'Date', 'Type', 'Category', 'Title', 'Amount', 'Recurring', 'Note']
      .map(utils.csvEscape)
      .join(',');
    var lines = [header];

    for (var i = 0; i < list.length; i++) {
      var tx = list[i];
      if (!tx) continue;
      var cat = tx.type === 'income' ? constants.INCOME_CATEGORY_MAP[tx.category] : constants.EXPENSE_CATEGORY_MAP[tx.category];
      lines.push([
        tx.id || '',
        tx.date || '',
        tx.type || '',
        cat ? cat.label : (tx.category || 'Other'),
        tx.title || '',
        utils.round(utils.safeNum(tx.amount, 0), 2),
        tx.recurring ? 'Yes' : 'No',
        tx.note || ''
      ].map(utils.csvEscape).join(','));
    }

    return lines.join('\r\n');
  }

  SW.storage = {
    STORAGE_KEY: STORAGE_KEY,
    BACKUP_KEY: BACKUP_KEY,
    load: load,
    save: save,
    connect: connect,
    disconnect: disconnect,
    clearCache: clearCache,
    flushRemote: flushRemote,
    loadDemo: loadDemo,
    exitDemo: exitDemo,
    resetAll: resetAll,
    upsertTransaction: upsertTransaction,
    deleteTransaction: deleteTransaction,
    updateBudgets: updateBudgets,
    dismissAlert: dismissAlert,
    restoreAlerts: restoreAlerts,
    exportJSON: exportJSON,
    importJSON: importJSON,
    exportTransactionsCSV: exportTransactionsCSV
  };
})(typeof window !== 'undefined' ? window : globalThis);
