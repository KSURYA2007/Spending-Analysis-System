/**
 * SpendWise — Demo Authentication, Bank Account Setup & Local Session Manager
 * Frontend-only module (no real banking integration, never stores PIN/OTP/CVV/bank passwords).
 * Classic IIFE script attached to window.SW.auth (works on http:// and file://).
 */
(function (root) {
  'use strict';

  var SW = (root.SW = root.SW || {});

  var STORAGE_KEY = 'spendwise_auth_v1';
  var DATA_VERSION = 1;
  var DEMO_USER_EMAIL = 'demo@spendwise.local';
  var MAX_INITIAL_BALANCE = 100000000; // ₹10 Cr
  var HASH_ROUNDS = 128;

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
  for (var tIdx = 0; tIdx < ACCOUNT_TYPES.length; tIdx++) {
    ACCOUNT_TYPE_MAP[ACCOUNT_TYPES[tIdx].id] = ACCOUNT_TYPES[tIdx];
  }

  var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // ---------- Synchronous Pure-JS SHA-256 (FIPS 180-4) ----------
  // Works on both http://localhost and file:// without crypto.subtle.

  var SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8Bytes(str) {
    var s = String(str || '');
    var bytes = [];
    for (var i = 0; i < s.length; i++) {
      var code = s.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
        var next = s.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          var cp = 0x10000 + (((code - 0xd800) << 10) | (next - 0xdc00));
          bytes.push(
            0xf0 | (cp >> 18),
            0x80 | ((cp >> 12) & 0x3f),
            0x80 | ((cp >> 6) & 0x3f),
            0x80 | (cp & 0x3f)
          );
          i += 1;
        } else {
          bytes.push(0xef, 0xbf, 0xbd);
        }
      } else {
        bytes.push(
          0xe0 | (code >> 12),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      }
    }
    return bytes;
  }

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256(message) {
    var msgBytes = utf8Bytes(message);
    var bitLen = msgBytes.length * 8;
    var bytes = msgBytes.slice();

    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) {
      bytes.push(0);
    }

    var highBits = Math.floor(bitLen / 0x100000000);
    var lowBits = bitLen >>> 0;
    bytes.push(
      (highBits >>> 24) & 0xff, (highBits >>> 16) & 0xff, (highBits >>> 8) & 0xff, highBits & 0xff,
      (lowBits >>> 24) & 0xff, (lowBits >>> 16) & 0xff, (lowBits >>> 8) & 0xff, lowBits & 0xff
    );

    var h0 = 0x6a09e667;
    var h1 = 0xbb67ae85;
    var h2 = 0x3c6ef372;
    var h3 = 0xa54ff53a;
    var h4 = 0x510e527f;
    var h5 = 0x9b05688c;
    var h6 = 0x1f83d9ab;
    var h7 = 0x5be0cd19;

    var w = new Array(64);
    for (var offset = 0; offset < bytes.length; offset += 64) {
      var i;
      for (i = 0; i < 16; i++) {
        var j = offset + i * 4;
        w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (i = 16; i < 64; i++) {
        var s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
        var s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      var a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (i = 0; i < 64; i++) {
        var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        var ch = ((e & f) ^ ((~e) & g)) >>> 0;
        var temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }

    function toHex(val) {
      return ('00000000' + (val >>> 0).toString(16)).slice(-8);
    }

    return toHex(h0) + toHex(h1) + toHex(h2) + toHex(h3) + toHex(h4) + toHex(h5) + toHex(h6) + toHex(h7);
  }

  function generateSalt() {
    var bytes = new Array(16);
    var filled = false;
    try {
      if (root.crypto && typeof root.crypto.getRandomValues === 'function') {
        var arr = new Uint8Array(16);
        root.crypto.getRandomValues(arr);
        for (var i = 0; i < 16; i++) bytes[i] = arr[i];
        filled = true;
      }
    } catch (e) {
      filled = false;
    }
    if (!filled) {
      var seed = String(Date.now()) + ':' + String(Math.random());
      var hex = sha256(seed);
      return hex.slice(0, 32);
    }
    var out = '';
    for (var j = 0; j < bytes.length; j++) {
      out += ('0' + bytes[j].toString(16)).slice(-2);
    }
    return out;
  }

  function hashPassword(password, salt) {
    var digest = sha256(String(salt) + ':' + String(password));
    for (var i = 1; i < HASH_ROUNDS; i++) {
      digest = sha256(digest + ':' + String(salt) + ':' + i);
    }
    return digest;
  }

  function safeEqual(a, b) {
    var sa = String(a || '');
    var sb = String(b || '');
    var len = Math.max(sa.length, sb.length);
    var diff = sa.length ^ sb.length;
    for (var i = 0; i < len; i++) {
      diff |= (sa.charCodeAt(i % (sa.length || 1)) ^ sb.charCodeAt(i % (sb.length || 1)));
    }
    return diff === 0;
  }

  // ---------- Storage Helpers ----------

  function hasStorage() {
    try {
      return typeof localStorage !== 'undefined' && localStorage !== null;
    } catch (e) {
      return false;
    }
  }

  function createEmptyAuth() {
    return {
      version: DATA_VERSION,
      users: [],
      session: null
    };
  }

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
      setupCompletedAt: typeof raw.setupCompletedAt === 'string' && raw.setupCompletedAt
        ? raw.setupCompletedAt
        : new Date().toISOString()
    };
  }

  function normalizeUser(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
    var name = typeof raw.name === 'string' ? raw.name.trim() : '';
    var email = normalizeEmail(raw.email);
    var passwordHash = typeof raw.passwordHash === 'string' ? raw.passwordHash : '';
    var salt = typeof raw.salt === 'string' ? raw.salt : '';
    if (!id || !name || !email || !passwordHash || !salt) return null;

    return {
      id: id,
      name: name.slice(0, 60),
      email: email,
      passwordHash: passwordHash,
      salt: salt,
      createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : new Date().toISOString(),
      bankAccount: normalizeBankAccount(raw.bankAccount)
    };
  }

  function normalizeSession(raw, users) {
    if (!raw || typeof raw !== 'object') return null;
    var userId = typeof raw.userId === 'string' ? raw.userId : '';
    if (!userId) return null;

    var matched = null;
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === userId) {
        matched = users[i];
        break;
      }
    }
    if (!matched) return null;

    return {
      userId: matched.id,
      email: matched.email,
      name: matched.name,
      loggedInAt: typeof raw.loggedInAt === 'string' && raw.loggedInAt ? raw.loggedInAt : new Date().toISOString(),
      isQuickDemo: Boolean(raw.isQuickDemo)
    };
  }

  function normalizeAuth(raw) {
    if (!raw || typeof raw !== 'object') return createEmptyAuth();
    var users = [];
    var seenEmails = {};
    var seenIds = {};
    if (Array.isArray(raw.users)) {
      for (var i = 0; i < raw.users.length; i++) {
        var u = normalizeUser(raw.users[i]);
        if (!u || seenEmails[u.email] || seenIds[u.id]) continue;
        seenEmails[u.email] = true;
        seenIds[u.id] = true;
        users.push(u);
      }
    }
    var session = normalizeSession(raw.session, users);
    return {
      version: DATA_VERSION,
      users: users,
      session: session
    };
  }

  function loadAuth() {
    if (!hasStorage()) return createEmptyAuth();
    try {
      var rawStr = localStorage.getItem(STORAGE_KEY);
      if (!rawStr) return createEmptyAuth();
      return normalizeAuth(JSON.parse(rawStr));
    } catch (e) {
      return createEmptyAuth();
    }
  }

  function saveAuth(data) {
    var normalized = normalizeAuth(data);
    if (hasStorage()) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch (e) {
        // Ignore storage quota errors gracefully
      }
    }
    return normalized;
  }

  function sanitizeUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      bankAccount: user.bankAccount ? Object.assign({}, user.bankAccount) : null
    };
  }

  function makeUserId() {
    if (SW.utils && typeof SW.utils.uid === 'function') {
      return SW.utils.uid('usr');
    }
    return 'usr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function findUserByEmail(users, email) {
    var norm = normalizeEmail(email);
    for (var i = 0; i < users.length; i++) {
      if (users[i].email === norm) return users[i];
    }
    return null;
  }

  function findUserById(users, id) {
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === id) return users[i];
    }
    return null;
  }

  // ---------- Pure Validators ----------

  function validateSignup(input) {
    var data = input && typeof input === 'object' ? input : {};
    var errors = {};

    var name = typeof data.name === 'string' ? data.name.trim() : '';
    if (name.length < 2) {
      errors.name = 'Please enter your name (at least 2 characters).';
    } else if (name.length > 60) {
      errors.name = 'Name must be 60 characters or fewer.';
    }

    var email = normalizeEmail(data.email);
    if (!email) {
      errors.email = 'Please enter your email address.';
    } else if (!EMAIL_REGEX.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }

    var password = typeof data.password === 'string' ? data.password : '';
    if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    } else if (password.length > 128) {
      errors.password = 'Password must be 128 characters or fewer.';
    }

    if (data.confirmPassword !== undefined) {
      var confirm = typeof data.confirmPassword === 'string' ? data.confirmPassword : '';
      if (confirm !== password) {
        errors.confirmPassword = 'Passwords do not match.';
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  function validateLogin(input) {
    var data = input && typeof input === 'object' ? input : {};
    var errors = {};

    var email = normalizeEmail(data.email);
    if (!email) {
      errors.email = 'Please enter your email address.';
    } else if (!EMAIL_REGEX.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }

    var password = typeof data.password === 'string' ? data.password : '';
    if (!password) {
      errors.password = 'Please enter your password.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  function validateBankSetup(input) {
    var data = input && typeof input === 'object' ? input : {};
    var errors = {};

    var bankName = typeof data.bankName === 'string' ? data.bankName.trim() : '';
    if (bankName.length < 2) {
      errors.bankName = 'Please enter or select a bank name (at least 2 characters).';
    } else if (bankName.length > 60) {
      errors.bankName = 'Bank name must be 60 characters or fewer.';
    }

    var accountType = typeof data.accountType === 'string' ? data.accountType.trim() : '';
    if (!accountType || !ACCOUNT_TYPE_MAP[accountType]) {
      errors.accountType = 'Please choose a valid account type.';
    }

    var rawBal = data.initialBalance;
    if (rawBal === '' || rawBal === null || rawBal === undefined) {
      errors.initialBalance = 'Please enter an initial balance (0 or higher).';
    } else {
      var num = Number(rawBal);
      if (!isFinite(num)) {
        errors.initialBalance = 'Initial balance must be a valid number.';
      } else if (num < 0) {
        errors.initialBalance = 'Initial balance cannot be negative.';
      } else if (num > MAX_INITIAL_BALANCE) {
        errors.initialBalance = 'Initial balance cannot exceed ₹10,00,00,000.';
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  // ---------- Public Session & Account API ----------

  function getSession() {
    var auth = loadAuth();
    return auth.session ? Object.assign({}, auth.session) : null;
  }

  function getCurrentUser() {
    var auth = loadAuth();
    if (!auth.session) return null;
    var user = findUserById(auth.users, auth.session.userId);
    return sanitizeUser(user);
  }

  function isAuthenticated() {
    return getSession() !== null;
  }

  function needsBankSetup() {
    var user = getCurrentUser();
    return Boolean(user && !user.bankAccount);
  }

  function firstErrorMessage(errors, fallback) {
    var keys = Object.keys(errors || {});
    return keys.length > 0 ? errors[keys[0]] : (fallback || 'Please check the highlighted fields.');
  }

  function signup(input) {
    var check = validateSignup(input);
    if (!check.valid) {
      return {
        ok: false,
        error: firstErrorMessage(check.errors, 'Invalid signup details.'),
        errors: check.errors
      };
    }

    var auth = loadAuth();
    var email = normalizeEmail(input.email);
    if (findUserByEmail(auth.users, email)) {
      var dupErrors = { email: 'An account with this email already exists. Please log in instead.' };
      return { ok: false, error: dupErrors.email, errors: dupErrors };
    }

    var salt = generateSalt();
    var nowIso = new Date().toISOString();
    var user = {
      id: makeUserId(),
      name: input.name.trim(),
      email: email,
      passwordHash: hashPassword(input.password, salt),
      salt: salt,
      createdAt: nowIso,
      bankAccount: null
    };

    var session = {
      userId: user.id,
      email: user.email,
      name: user.name,
      loggedInAt: nowIso,
      isQuickDemo: false
    };

    auth.users.push(user);
    auth.session = session;
    saveAuth(auth);

    return {
      ok: true,
      user: sanitizeUser(user),
      session: Object.assign({}, session)
    };
  }

  function login(input) {
    var check = validateLogin(input);
    if (!check.valid) {
      return {
        ok: false,
        error: firstErrorMessage(check.errors, 'Invalid login details.'),
        errors: check.errors
      };
    }

    var auth = loadAuth();
    var email = normalizeEmail(input.email);
    var user = findUserByEmail(auth.users, email);
    if (!user) {
      return {
        ok: false,
        error: 'Incorrect email or password.',
        errors: { email: 'Incorrect email or password.' }
      };
    }

    var candidateHash = hashPassword(input.password, user.salt);
    if (!safeEqual(candidateHash, user.passwordHash)) {
      return {
        ok: false,
        error: 'Incorrect email or password.',
        errors: { password: 'Incorrect email or password.' }
      };
    }

    var session = {
      userId: user.id,
      email: user.email,
      name: user.name,
      loggedInAt: new Date().toISOString(),
      isQuickDemo: email === DEMO_USER_EMAIL
    };

    auth.session = session;
    saveAuth(auth);

    return {
      ok: true,
      user: sanitizeUser(user),
      session: Object.assign({}, session)
    };
  }

  function startQuickDemoSession() {
    var auth = loadAuth();
    var nowIso = new Date().toISOString();
    var user = findUserByEmail(auth.users, DEMO_USER_EMAIL);

    if (!user) {
      var salt = generateSalt();
      user = {
        id: 'usr-demo-aarav',
        name: 'Aarav Sharma',
        email: DEMO_USER_EMAIL,
        passwordHash: hashPassword(generateSalt(), salt),
        salt: salt,
        createdAt: nowIso,
        bankAccount: {
          bankName: 'State Bank of India',
          accountType: 'student',
          initialBalance: 12000,
          setupCompletedAt: nowIso
        }
      };
      auth.users.push(user);
    } else if (!user.bankAccount) {
      user.bankAccount = {
        bankName: 'State Bank of India',
        accountType: 'student',
        initialBalance: 12000,
        setupCompletedAt: nowIso
      };
    }

    var session = {
      userId: user.id,
      email: user.email,
      name: user.name,
      loggedInAt: nowIso,
      isQuickDemo: true
    };

    auth.session = session;
    saveAuth(auth);

    return {
      ok: true,
      user: sanitizeUser(user),
      session: Object.assign({}, session)
    };
  }

  function saveBankAccount(input) {
    var auth = loadAuth();
    if (!auth.session) {
      return {
        ok: false,
        error: 'Please log in before saving bank account details.',
        errors: {}
      };
    }

    var check = validateBankSetup(input);
    if (!check.valid) {
      return {
        ok: false,
        error: firstErrorMessage(check.errors, 'Invalid bank account details.'),
        errors: check.errors
      };
    }

    var user = findUserById(auth.users, auth.session.userId);
    if (!user) {
      return {
        ok: false,
        error: 'Active user profile not found. Please log in again.',
        errors: {}
      };
    }

    user.bankAccount = {
      bankName: input.bankName.trim(),
      accountType: input.accountType.trim(),
      initialBalance: Math.round(Number(input.initialBalance) * 100) / 100,
      setupCompletedAt: new Date().toISOString()
    };

    saveAuth(auth);
    return {
      ok: true,
      user: sanitizeUser(user)
    };
  }

  function logout() {
    var auth = loadAuth();
    auth.session = null;
    saveAuth(auth);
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
    DEMO_USER_EMAIL: DEMO_USER_EMAIL,
    validateSignup: validateSignup,
    validateLogin: validateLogin,
    validateBankSetup: validateBankSetup,
    loadAuth: loadAuth,
    saveAuth: saveAuth,
    getSession: getSession,
    getCurrentUser: getCurrentUser,
    isAuthenticated: isAuthenticated,
    needsBankSetup: needsBankSetup,
    signup: signup,
    login: login,
    startQuickDemoSession: startQuickDemoSession,
    saveBankAccount: saveBankAccount,
    logout: logout,
    getAccountTypeLabel: getAccountTypeLabel,
    _sha256: sha256
  };
})(typeof window !== 'undefined' ? window : globalThis);
