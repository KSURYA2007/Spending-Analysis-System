/**
 * SpendWise — PostgreSQL account sessions and local demo profile
 * Classic IIFE module attached to window.SW.auth
 */
(function (root) {
  'use strict';

  var SW = (root.SW = root.SW || {});
  var STORAGE_KEY = 'spendwise_auth_v1';
  var DATA_VERSION = 2;
  var MAX_INITIAL_BALANCE = 100000000;
  var ACCOUNT_TYPES = [
    { id: 'savings', label: 'Savings Account', short: 'Savings', desc: 'Everyday personal banking' },
    { id: 'student', label: 'Student Account', short: 'Student', desc: 'Zero-balance campus account' },
    { id: 'salary', label: 'Salary Account', short: 'Salary', desc: 'Monthly income & expenses' },
    { id: 'current', label: 'Current Account', short: 'Current', desc: 'Freelance or business use' },
    { id: 'wallet', label: 'Digital Wallet', short: 'Wallet', desc: 'UPI or pocket spending wallet' }
  ];
  var BANK_SUGGESTIONS = [
    'HDFC Bank',
    'State Bank of India',
    'ICICI Bank',
    'Axis Bank',
    'Kotak Mahindra Bank',
    'IndusInd Bank'
  ];
  var ACCOUNT_TYPE_MAP = {};
  ACCOUNT_TYPES.forEach(function (item) { ACCOUNT_TYPE_MAP[item.id] = item; });
  var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function normalizeEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : '';
  }

  function normalizeBankAccount(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var bankName = typeof raw.bankName === 'string' ? raw.bankName.trim() : '';
    var accountType = typeof raw.accountType === 'string' && ACCOUNT_TYPE_MAP[raw.accountType] ? raw.accountType : '';
    var initialBalance = Number(raw.initialBalance);
    if (bankName.length < 2 || !accountType || !isFinite(initialBalance) || initialBalance < 0 || initialBalance > MAX_INITIAL_BALANCE) {
      return null;
    }
    return {
      bankName: bankName.slice(0, 60),
      accountType: accountType,
      initialBalance: Math.round(initialBalance * 100) / 100,
      setupCompletedAt: typeof raw.setupCompletedAt === 'string' ? raw.setupCompletedAt : new Date().toISOString()
    };
  }

  function normalizeUser(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var name = typeof raw.name === 'string' ? raw.name.trim() : '';
    var email = normalizeEmail(raw.email);
    var id = raw.id === undefined || raw.id === null ? '' : String(raw.id);
    if (!id || !name || !email) return null;
    return {
      id: id,
      name: name.slice(0, 100),
      email: email,
      currency: typeof raw.currency === 'string' ? raw.currency : 'INR',
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
      bankAccount: normalizeBankAccount(raw.bankAccount)
    };
  }

  function createEmptyAuth() {
    return { version: DATA_VERSION, session: null, user: null };
  }

  function loadAuth() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyAuth();
      var parsed = JSON.parse(raw);
      var user = normalizeUser(parsed.user);
      var session = parsed.session && user
        ? {
            userId: user.id,
            email: user.email,
            name: user.name,
            loggedInAt: typeof parsed.session.loggedInAt === 'string' ? parsed.session.loggedInAt : new Date().toISOString(),
            isQuickDemo: Boolean(parsed.session.isQuickDemo)
          }
        : null;
      return { version: DATA_VERSION, session: session, user: session ? user : null };
    } catch (error) {
      return createEmptyAuth();
    }
  }

  function saveAuth(data) {
    var user = normalizeUser(data && data.user);
    var session = data && data.session && user
      ? {
          userId: user.id,
          email: user.email,
          name: user.name,
          loggedInAt: data.session.loggedInAt || new Date().toISOString(),
          isQuickDemo: Boolean(data.session.isQuickDemo)
        }
      : null;
    var normalized = { version: DATA_VERSION, session: session, user: session ? user : null };
    try {
      if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch (error) {
      throw new Error('Could not save your local session. Check browser storage settings.');
    }
    return normalized;
  }

  function sanitizeUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      currency: user.currency || 'INR',
      createdAt: user.createdAt,
      bankAccount: user.bankAccount ? Object.assign({}, user.bankAccount) : null
    };
  }

  function validateSignup(input) {
    var data = input && typeof input === 'object' ? input : {};
    var errors = {};
    var name = typeof data.name === 'string' ? data.name.trim() : '';
    var email = normalizeEmail(data.email);
    var password = typeof data.password === 'string' ? data.password : '';
    if (name.length < 2) errors.name = 'Please enter your name (at least 2 characters).';
    else if (name.length > 100) errors.name = 'Name must be 100 characters or fewer.';
    if (!email) errors.email = 'Please enter your email address.';
    else if (email.length > 255 || !EMAIL_REGEX.test(email)) errors.email = 'Please enter a valid email address.';
    if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
    else if (password.length > 128) errors.password = 'Password must be 128 characters or fewer.';
    if (data.confirmPassword !== undefined && data.confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function validateLogin(input) {
    var data = input && typeof input === 'object' ? input : {};
    var errors = {};
    var email = normalizeEmail(data.email);
    var password = typeof data.password === 'string' ? data.password : '';
    if (!email) errors.email = 'Please enter your email address.';
    else if (!EMAIL_REGEX.test(email)) errors.email = 'Please enter a valid email address.';
    if (!password) errors.password = 'Please enter your password.';
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function validateBankSetup(input) {
    var data = input && typeof input === 'object' ? input : {};
    var errors = {};
    var bankName = typeof data.bankName === 'string' ? data.bankName.trim() : '';
    var accountType = typeof data.accountType === 'string' ? data.accountType.trim() : '';
    var balance = Number(data.initialBalance);
    if (bankName.length < 2) errors.bankName = 'Please enter a bank name (at least 2 characters).';
    else if (bankName.length > 60) errors.bankName = 'Bank name must be 60 characters or fewer.';
    if (!ACCOUNT_TYPE_MAP[accountType]) errors.accountType = 'Please choose a valid account type.';
    if (data.initialBalance === '' || !isFinite(balance) || balance < 0 || balance > MAX_INITIAL_BALANCE) {
      errors.initialBalance = 'Enter a balance from ₹0 to ₹10,00,00,000.';
    }
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function currentAuthResult(user, accessToken, refreshToken, isQuickDemo) {
    var normalizedUser = normalizeUser(user);
    if (!normalizedUser) throw new Error('The server returned an invalid user profile.');
    SW.api.setToken(isQuickDemo ? null : { accessToken: accessToken, refreshToken: refreshToken });
    var saved = saveAuth({
      user: normalizedUser,
      session: { loggedInAt: new Date().toISOString(), isQuickDemo: Boolean(isQuickDemo) }
    });
    return { ok: true, user: sanitizeUser(saved.user), session: Object.assign({}, saved.session) };
  }

  async function signup(input) {
    var check = validateSignup(input);
    if (!check.valid) return { ok: false, error: Object.values(check.errors)[0], errors: check.errors };
    try {
      var response = await SW.api.request('/auth/register', {
        method: 'POST',
        body: { name: input.name.trim(), email: normalizeEmail(input.email), password: input.password }
      });
      if (response.confirmationRequired) {
        return { ok: false, error: response.message, errors: {} };
      }
      return currentAuthResult(response.user, response.accessToken, response.refreshToken, false);
    } catch (error) {
      var errors = error.status === 409 ? { email: error.message } : {};
      return { ok: false, error: error.message, errors: errors };
    }
  }

  async function login(input) {
    var check = validateLogin(input);
    if (!check.valid) return { ok: false, error: Object.values(check.errors)[0], errors: check.errors };
    try {
      var response = await SW.api.request('/auth/login', {
        method: 'POST',
        body: { email: normalizeEmail(input.email), password: input.password }
      });
      return currentAuthResult(response.user, response.accessToken, response.refreshToken, false);
    } catch (error) {
      var errors = error.status === 401 ? { password: error.message } : {};
      return { ok: false, error: error.message, errors: errors };
    }
  }

  async function restoreSession() {
    var auth = loadAuth();
    if (auth.session && auth.session.isQuickDemo) return true;
    if (!SW.api.getToken()) {
      saveAuth(createEmptyAuth());
      return false;
    }
    try {
      var response = await SW.api.request('/auth/me');
      var priorBank = auth.user && auth.user.email === response.user.email ? auth.user.bankAccount : null;
      currentAuthResult(Object.assign({}, response.user, { bankAccount: priorBank }), SW.api.getToken(), false);
      return true;
    } catch (error) {
      if (error.status === 401) {
        await logout();
        return false;
      }
      throw error;
    }
  }

  function getSession() {
    var auth = loadAuth();
    return auth.session ? Object.assign({}, auth.session) : null;
  }

  function getCurrentUser() {
    var auth = loadAuth();
    return auth.session ? sanitizeUser(auth.user) : null;
  }

  function isAuthenticated() {
    return getSession() !== null;
  }

  function needsBankSetup() {
    return false;
  }

  function startQuickDemoSession() {
    var now = new Date().toISOString();
    var user = {
      id: 'local-demo',
      name: 'Aarav Sharma',
      email: 'demo@spendwise.local',
      currency: 'INR',
      createdAt: now,
      bankAccount: {
        bankName: 'State Bank of India',
        accountType: 'student',
        initialBalance: 12000,
        setupCompletedAt: now
      }
    };
    return currentAuthResult(user, null, null, true);
  }

  function saveBankAccount(input) {
    var auth = loadAuth();
    if (!auth.session) return { ok: false, error: 'Please log in before saving account details.', errors: {} };
    var check = validateBankSetup(input);
    if (!check.valid) return { ok: false, error: Object.values(check.errors)[0], errors: check.errors };
    auth.user.bankAccount = {
      bankName: input.bankName.trim(),
      accountType: input.accountType.trim(),
      initialBalance: Math.round(Number(input.initialBalance) * 100) / 100,
      setupCompletedAt: new Date().toISOString()
    };
    var saved = saveAuth(auth);
    return { ok: true, user: sanitizeUser(saved.user) };
  }

  async function logout() {
    try {
      if (SW.api && SW.api.getToken()) {
        await SW.api.request('/auth/logout', { method: 'POST' });
      }
    } catch (error) {
      console.error('[SpendWise] Supabase logout failed:', error);
    } finally {
      if (SW.api) SW.api.setToken(null);
      saveAuth(createEmptyAuth());
    }
    return { ok: true };
  }

  function getAccountTypeLabel(id, preferShort) {
    var info = ACCOUNT_TYPE_MAP[id];
    if (!info) return 'Account';
    return preferShort ? info.short : info.label;
  }

  SW.auth = {
    STORAGE_KEY: STORAGE_KEY,
    ACCOUNT_TYPES: ACCOUNT_TYPES,
    BANK_SUGGESTIONS: BANK_SUGGESTIONS,
    validateSignup: validateSignup,
    validateLogin: validateLogin,
    validateBankSetup: validateBankSetup,
    loadAuth: loadAuth,
    saveAuth: saveAuth,
    restoreSession: restoreSession,
    getSession: getSession,
    getCurrentUser: getCurrentUser,
    isAuthenticated: isAuthenticated,
    needsBankSetup: needsBankSetup,
    signup: signup,
    login: login,
    startQuickDemoSession: startQuickDemoSession,
    saveBankAccount: saveBankAccount,
    logout: logout,
    getAccountTypeLabel: getAccountTypeLabel
  };
})(typeof window !== 'undefined' ? window : globalThis);
