(function () {
  'use strict';

  window.SW = window.SW || {};

  function utils() { return window.SW.utils || {}; }
  function ui() { return window.SW.ui || {}; }
  function auth() { return window.SW.auth || {}; }

  function esc(val) {
    if (utils().escapeHtml) return utils().escapeHtml(String(val == null ? '' : val));
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(amount) {
    var n = Number(amount);
    if (!Number.isFinite(n) || n < 0) n = 0;
    if (utils().formatCurrency) return utils().formatCurrency(n, 'INR', false);
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }

  function icon(name, size) {
    if (ui().icon) return ui().icon(name, size || 16);
    return '';
  }

  function firstNameOf(user) {
    var name = user && user.name ? String(user.name).trim() : '';
    if (!name) return 'there';
    return name.split(/\s+/)[0] || 'there';
  }

  function brandMarkSvg() {
    return (
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>' +
      '<path d="m8.5 12.5 2.5 2.5 4.5-5"></path>' +
      '</svg>'
    );
  }

  function setFieldError(form, fieldName, message) {
    var input = form.querySelector('[name="' + fieldName + '"]');
    var errEl = form.querySelector('[data-error-for="' + fieldName + '"]');
    if (input) {
      input.classList.toggle('field-invalid', !!message);
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
    if (errEl) {
      errEl.textContent = message || '';
      errEl.classList.toggle('hidden', !message);
    }
  }

  function clearAllErrors(form) {
    form.querySelectorAll('[data-error-for]').forEach(function (el) {
      el.textContent = '';
      el.classList.add('hidden');
    });
    form.querySelectorAll('.field-invalid').forEach(function (el) {
      el.classList.remove('field-invalid');
      el.setAttribute('aria-invalid', 'false');
    });
    var alertBox = form.querySelector('[data-auth-alert]');
    if (alertBox) {
      alertBox.textContent = '';
      alertBox.classList.add('hidden');
    }
  }

  function showFormAlert(form, message) {
    var alertBox = form.querySelector('[data-auth-alert]');
    if (!alertBox) return;
    alertBox.textContent = message || '';
    alertBox.classList.toggle('hidden', !message);
  }

  function bindPasswordToggles(root) {
    root.querySelectorAll('[data-toggle-pw]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-toggle-pw');
        var input = root.querySelector('#' + targetId);
        if (!input) return;
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        btn.setAttribute('aria-pressed', show ? 'true' : 'false');
        btn.innerHTML = icon(show ? 'eyeOff' : 'eye', 16);
      });
    });
  }

  function accountTypeCardsHtml(selectedType) {
    var list = (auth().ACCOUNT_TYPES && Array.isArray(auth().ACCOUNT_TYPES))
      ? auth().ACCOUNT_TYPES
      : [
          { id: 'savings', label: 'Savings Account', short: 'Savings', desc: 'Everyday personal banking' },
          { id: 'student', label: 'Student Account', short: 'Student', desc: 'Zero-balance campus account' },
          { id: 'salary', label: 'Salary Account', short: 'Salary', desc: 'Monthly income & expenses' },
          { id: 'current', label: 'Current Account', short: 'Current', desc: 'Freelance or business use' },
          { id: 'wallet', label: 'Digital Wallet', short: 'Wallet', desc: 'UPI or pocket spending wallet' }
        ];
    var activeId = selectedType || 'savings';
    return list.map(function (t) {
      var isSel = t.id === activeId;
      return (
        '<label class="account-type-card' + (isSel ? ' active' : '') + '" data-type-card="' + esc(t.id) + '">' +
        '  <input type="radio" name="accountType" value="' + esc(t.id) + '"' + (isSel ? ' checked' : '') + ' class="sr-only">' +
        '  <span class="account-type-title">' + esc(t.label) + '</span>' +
        '  <span class="account-type-desc">' + esc(t.desc || '') + '</span>' +
        '</label>'
      );
    }).join('');
  }

  function bankChipsHtml(currentBankName) {
    var suggestions = (auth().BANK_SUGGESTIONS && Array.isArray(auth().BANK_SUGGESTIONS))
      ? auth().BANK_SUGGESTIONS
      : ['HDFC Bank', 'State Bank of India', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'IndusInd Bank'];
    var norm = String(currentBankName || '').trim().toLowerCase();
    return suggestions.map(function (name) {
      var isSel = norm && name.toLowerCase() === norm;
      return '<button type="button" class="bank-chip' + (isSel ? ' active' : '') + '" data-bank-pick="' + esc(name) + '">' + esc(name) + '</button>';
    }).join('');
  }

  function wireBankFormInteractions(root) {
    var bankInput = root.querySelector('[name="bankName"]');
    var balInput = root.querySelector('[name="initialBalance"]');
    var balPreview = root.querySelector('[data-balance-preview]');

    function syncBankChips() {
      if (!bankInput) return;
      var norm = String(bankInput.value || '').trim().toLowerCase();
      root.querySelectorAll('[data-bank-pick]').forEach(function (chip) {
        var name = String(chip.getAttribute('data-bank-pick') || '').toLowerCase();
        chip.classList.toggle('active', !!norm && name === norm);
      });
    }

    function syncBalancePreview() {
      if (!balPreview || !balInput) return;
      var raw = String(balInput.value || '').trim();
      var n = Number(raw);
      balPreview.textContent = (!raw || !Number.isFinite(n) || n < 0) ? '₹0' : fmtMoney(n);
    }

    root.querySelectorAll('[data-bank-pick]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        if (!bankInput) return;
        bankInput.value = chip.getAttribute('data-bank-pick') || '';
        bankInput.dispatchEvent(new Event('input', { bubbles: true }));
        syncBankChips();
      });
    });

    if (bankInput) {
      bankInput.addEventListener('input', syncBankChips);
    }

    root.querySelectorAll('[data-type-card]').forEach(function (card) {
      var radio = card.querySelector('input[type="radio"]');
      if (!radio) return;
      radio.addEventListener('change', function () {
        root.querySelectorAll('[data-type-card]').forEach(function (c) {
          c.classList.toggle('active', c === card);
        });
      });
    });

    if (balInput) {
      balInput.addEventListener('input', syncBalancePreview);
      syncBalancePreview();
    }
    syncBankChips();
  }

  /* =========================================================================
   * 1. AUTH VIEW (Log In / Sign Up / Quick Explore Demo)
   * ========================================================================= */
  function renderAuthView(container, options) {
    if (!container) return;
    options = options || {};
    var mode = options.mode === 'signup' ? 'signup' : 'login';
    var onAuthSuccess = typeof options.onAuthSuccess === 'function' ? options.onAuthSuccess : function () {};
    var onQuickDemo = typeof options.onQuickDemo === 'function' ? options.onQuickDemo : function () {};

    function paint(activeMode, prefillEmail) {
      var isSignup = activeMode === 'signup';
      var formHtml = isSignup
        ? (
          '<form id="auth-form" class="auth-form" novalidate>' +
          '  <div class="auth-alert hidden" data-auth-alert role="alert"></div>' +
          '  <div class="auth-field">' +
          '    <label class="form-label" for="auth-name">Full Name</label>' +
          '    <input id="auth-name" name="name" type="text" class="form-control" autocomplete="name" placeholder="e.g., Aarav Sharma" maxlength="60">' +
          '    <span class="auth-error hidden" data-error-for="name"></span>' +
          '  </div>' +
          '  <div class="auth-field">' +
          '    <label class="form-label" for="auth-email">Email Address</label>' +
          '    <input id="auth-email" name="email" type="email" class="form-control" autocomplete="email" placeholder="you@example.com" value="' + esc(prefillEmail || '') + '">' +
          '    <span class="auth-error hidden" data-error-for="email"></span>' +
          '  </div>' +
          '  <div class="auth-field">' +
          '    <label class="form-label" for="auth-password">Password</label>' +
          '    <div class="auth-input-wrap">' +
          '      <input id="auth-password" name="password" type="password" data-password-input class="form-control" autocomplete="new-password" placeholder="At least 8 characters">' +
          '      <button type="button" class="auth-password-toggle" data-toggle-pw="auth-password" aria-label="Show password" aria-pressed="false">' + icon('eye', 16) + '</button>' +
          '    </div>' +
          '    <span class="auth-error hidden" data-error-for="password"></span>' +
          '  </div>' +
          '  <div class="auth-field">' +
          '    <label class="form-label" for="auth-confirm">Confirm Password</label>' +
          '    <div class="auth-input-wrap">' +
          '      <input id="auth-confirm" name="confirmPassword" type="password" data-password-input class="form-control" autocomplete="new-password" placeholder="Re-enter your password">' +
          '      <button type="button" class="auth-password-toggle" data-toggle-pw="auth-confirm" aria-label="Show password" aria-pressed="false">' + icon('eye', 16) + '</button>' +
          '    </div>' +
          '    <span class="auth-error hidden" data-error-for="confirmPassword"></span>' +
          '  </div>' +
          '  <button type="submit" class="btn btn-primary auth-submit-btn">Create Demo Account</button>' +
          '</form>'
        )
        : (
          '<form id="auth-form" class="auth-form" novalidate>' +
          '  <div class="auth-alert hidden" data-auth-alert role="alert"></div>' +
          '  <div class="auth-field">' +
          '    <label class="form-label" for="auth-email">Email Address</label>' +
          '    <input id="auth-email" name="email" type="email" class="form-control" autocomplete="email" placeholder="you@example.com" value="' + esc(prefillEmail || '') + '">' +
          '    <span class="auth-error hidden" data-error-for="email"></span>' +
          '  </div>' +
          '  <div class="auth-field">' +
          '    <label class="form-label" for="auth-password">Password</label>' +
          '    <div class="auth-input-wrap">' +
          '      <input id="auth-password" name="password" type="password" data-password-input class="form-control" autocomplete="current-password" placeholder="Enter your password">' +
          '      <button type="button" class="auth-password-toggle" data-toggle-pw="auth-password" aria-label="Show password" aria-pressed="false">' + icon('eye', 16) + '</button>' +
          '    </div>' +
          '    <span class="auth-error hidden" data-error-for="password"></span>' +
          '  </div>' +
          '  <button type="submit" class="btn btn-primary auth-submit-btn">Log In</button>' +
          '</form>'
        );

      container.innerHTML =
        '<div class="auth-shell">' +
        '  <section class="auth-showcase" aria-label="About SpendWise">' +
        '    <div class="auth-brand">' +
        '      <div class="brand-mark" aria-hidden="true">' + brandMarkSvg() + '</div>' +
        '      <span class="brand-name">Spend<span>Wise</span></span>' +
        '      <span class="badge badge-estimate">Demo Mode · Local Only</span>' +
        '    </div>' +
        '    <h1 class="auth-headline">Calm, intelligent money &mdash; <em>in clear sight.</em></h1>' +
        '    <p class="auth-subcopy">Track your daily flow, spot risks before they spiral, and test spending decisions live inside a private browser-only workspace.</p>' +
        '    <div class="auth-preview-card" aria-hidden="true">' +
        '      <div class="auth-preview-wave"></div>' +
        '      <div class="auth-preview-content">' +
        '        <div class="auth-preview-label">Sample Liquid Balance</div>' +
        '        <div class="auth-preview-amount">₹12,000</div>' +
        '        <div class="auth-preview-meta">' +
        '          <span>Risk Pulse</span><span>&bull;</span><span>Spending Orbit</span><span>&bull;</span><span>What-If Studio</span>' +
        '        </div>' +
        '      </div>' +
        '    </div>' +
        '    <div class="auth-whispers">' +
        '      <div class="auth-whisper-item"><span class="auth-whisper-dot" aria-hidden="true"></span><span>6 local financial risk detectors &amp; Health Score</span></div>' +
        '      <div class="auth-whisper-item"><span class="auth-whisper-dot" aria-hidden="true"></span><span>Instant What-If Simulator with zero data loss</span></div>' +
        '      <div class="auth-whisper-item"><span class="auth-whisper-dot" aria-hidden="true"></span><span>Interactive Spending Orbit, Pulse &amp; 90-day Heatmap</span></div>' +
        '    </div>' +
        '  </section>' +

        '  <section class="auth-card" aria-label="' + (isSignup ? 'Sign Up' : 'Log In') + '">' +
        '    <div class="auth-card-header">' +
        '      <div class="auth-tabs" role="tablist" aria-label="Authentication mode">' +
        '        <button type="button" class="auth-tab' + (!isSignup ? ' active' : '') + '" data-auth-tab="login" role="tab" aria-selected="' + (!isSignup ? 'true' : 'false') + '">Log In</button>' +
        '        <button type="button" class="auth-tab' + (isSignup ? ' active' : '') + '" data-auth-tab="signup" role="tab" aria-selected="' + (isSignup ? 'true' : 'false') + '">Sign Up</button>' +
        '      </div>' +
        '      <h2 class="auth-card-title">' + (isSignup ? 'Create your profile' : 'Welcome back') + '</h2>' +
        '    <p class="auth-card-subtitle">' + (isSignup ? 'Create your SpendWise account. You can add an optional demo bank profile later.' : 'Sign in to load your account data from SpendWise.') + '</p>' +
        '    </div>' +
        formHtml +
        '    <div class="auth-divider"><span>or</span></div>' +
        '    <button type="button" class="btn auth-demo-btn" data-action="quick-demo">' + icon('sparkles', 16) + ' <span>Quick Explore (Demo Account)</span></button>' +
        '    <div class="auth-safety-note" role="note">' +
        icon('shield', 16) +
        '      <span><strong>Account login uses the SpendWise backend.</strong> Optional bank details are demo-only and saved in this browser. Never enter real banking passwords, PIN, OTP, or CVV.</span>' +
        '    </div>' +
        '  </section>' +
        '</div>';

      bindPasswordToggles(container);

      // Tab switch
      container.querySelectorAll('[data-auth-tab]').forEach(function (tabBtn) {
        tabBtn.addEventListener('click', function () {
          var nextMode = tabBtn.getAttribute('data-auth-tab');
          var emailInput = container.querySelector('#auth-email');
          var keepEmail = emailInput ? emailInput.value : '';
          if (nextMode !== activeMode) paint(nextMode, keepEmail);
        });
      });

      // Quick Demo
      var quickBtn = container.querySelector('[data-action="quick-demo"]');
      if (quickBtn) {
        quickBtn.addEventListener('click', function () {
          onQuickDemo();
        });
      }

      // Form Submit
      var form = container.querySelector('#auth-form');
      if (form) {
        form.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          clearAllErrors(form);
          var submitButton = form.querySelector('[type="submit"]');
          if (submitButton) submitButton.disabled = true;
          try {
            if (activeMode === 'signup') {
              var signupPayload = {
                name: (form.querySelector('#auth-name') || {}).value || '',
                email: (form.querySelector('#auth-email') || {}).value || '',
                password: (form.querySelector('#auth-password') || {}).value || '',
                confirmPassword: (form.querySelector('#auth-confirm') || {}).value || ''
              };
              var res = auth().signup ? await auth().signup(signupPayload) : { ok: false, error: 'Auth module unavailable.' };
              if (!res.ok) {
                if (res.errors && typeof res.errors === 'object') {
                  Object.keys(res.errors).forEach(function (k) { setFieldError(form, k, res.errors[k]); });
                }
                if (res.error) showFormAlert(form, res.error);
                return;
              }
              await onAuthSuccess(res, 'signup');
            } else {
              var loginPayload = {
                email: (form.querySelector('#auth-email') || {}).value || '',
                password: (form.querySelector('#auth-password') || {}).value || ''
              };
              var lRes = auth().login ? await auth().login(loginPayload) : { ok: false, error: 'Auth module unavailable.' };
              if (!lRes.ok) {
                if (lRes.errors && typeof lRes.errors === 'object') {
                  Object.keys(lRes.errors).forEach(function (k) { setFieldError(form, k, lRes.errors[k]); });
                }
                if (lRes.error) showFormAlert(form, lRes.error);
                return;
              }
              await onAuthSuccess(lRes, 'login');
            }
          } catch (error) {
            showFormAlert(form, error && error.message ? error.message : 'Could not connect to your account.');
          } finally {
            if (submitButton) submitButton.disabled = false;
          }
        });
      }
    }

    paint(mode, '');
  }

  /* =========================================================================
   * 2. BANK ACCOUNT SETUP VIEW (Step 2 of 2)
   * ========================================================================= */
  function renderBankSetupView(container, options) {
    if (!container) return;
    options = options || {};
    var user = options.user || (auth().getCurrentUser ? auth().getCurrentUser() : null);
    var onComplete = typeof options.onComplete === 'function' ? options.onComplete : function () {};
    var onLogout = typeof options.onLogout === 'function' ? options.onLogout : function () {};
    var existing = (user && user.bankAccount) ? user.bankAccount : null;
    var initBank = existing ? existing.bankName : '';
    var initType = existing ? existing.accountType : 'savings';
    var initBal = existing && Number.isFinite(Number(existing.initialBalance)) ? String(existing.initialBalance) : '';

    container.innerHTML =
      '<div class="bank-setup-shell">' +
      '  <section class="auth-card bank-setup-card" aria-label="Demo Bank Account Setup">' +
      '    <div class="row-between" style="flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
      '      <div class="row" style="gap:10px;align-items:center;">' +
      '        <div class="brand-mark" aria-hidden="true">' + brandMarkSvg() + '</div>' +
      '        <span class="brand-name">Spend<span>Wise</span></span>' +
      '      </div>' +
      '      <span class="badge badge-estimate">Demo Mode · Step 2 of 2</span>' +
      '    </div>' +
      '    <h2 class="auth-card-title">Welcome, ' + esc(firstNameOf(user)) + '</h2>' +
      '    <p class="auth-card-subtitle">Configure a manual demo bank account so your Liquid Balance shows realistic context.</p>' +

      '    <div class="auth-safety-note" role="note" style="margin:14px 0 20px;">' +
      icon('shield', 16) +
      '      <span><strong>Enter sample / manual bank details only.</strong> Never enter real banking passwords, PIN, OTP, or CVV.</span>' +
      '    </div>' +

      '    <form id="bank-setup-form" class="auth-form" novalidate>' +
      '      <div class="auth-alert hidden" data-auth-alert role="alert"></div>' +
      '      <div class="auth-field">' +
      '        <label class="form-label" for="setup-bank-name">Bank Name</label>' +
      '        <input id="setup-bank-name" name="bankName" type="text" class="form-control" maxlength="60" placeholder="e.g., State Bank of India" value="' + esc(initBank) + '">' +
      '        <div class="bank-chip-grid" aria-label="Quick-pick banks">' + bankChipsHtml(initBank) + '</div>' +
      '        <span class="auth-error hidden" data-error-for="bankName"></span>' +
      '      </div>' +

      '      <div class="auth-field">' +
      '        <span class="form-label">Account Type</span>' +
      '        <div class="account-type-grid" role="radiogroup" aria-label="Account type">' + accountTypeCardsHtml(initType) + '</div>' +
      '        <span class="auth-error hidden" data-error-for="accountType"></span>' +
      '      </div>' +

      '      <div class="auth-field">' +
      '        <div class="row-between" style="align-items:center;gap:8px;flex-wrap:wrap;">' +
      '          <label class="form-label" for="setup-initial-balance" style="margin:0;">Initial Balance (₹)</label>' +
      '          <span class="balance-preview-pill mono" data-balance-preview>' + esc(initBal ? fmtMoney(initBal) : '₹0') + '</span>' +
      '        </div>' +
      '        <input id="setup-initial-balance" name="initialBalance" type="number" class="form-control mono" min="0" step="1" max="100000000" placeholder="e.g., 12000" value="' + esc(initBal) + '">' +
      '        <span class="auth-error hidden" data-error-for="initialBalance"></span>' +
      '      </div>' +

      '      <div class="row-between" style="gap:12px;flex-wrap:wrap;margin-top:8px;">' +
      '        <button type="button" class="btn btn-ghost" data-action="setup-logout">Log out</button>' +
      '        <button type="submit" class="btn btn-primary">' + icon('check', 16) + ' Save &amp; Continue to Dashboard</button>' +
      '      </div>' +
      '    </form>' +
      '  </section>' +
      '</div>';

    var form = container.querySelector('#bank-setup-form');
    wireBankFormInteractions(container);

    var logoutBtn = container.querySelector('[data-action="setup-logout"]');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        onLogout();
      });
    }

    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearAllErrors(form);
        var checkedRadio = form.querySelector('input[name="accountType"]:checked');
        var rawBal = (form.querySelector('#setup-initial-balance') || {}).value;
        var payload = {
          bankName: (form.querySelector('#setup-bank-name') || {}).value || '',
          accountType: checkedRadio ? checkedRadio.value : 'savings',
          initialBalance: rawBal === '' ? NaN : Number(rawBal)
        };
        if (auth().validateBankSetup) {
          var v = auth().validateBankSetup(payload);
          if (!v.valid) {
            Object.keys(v.errors || {}).forEach(function (k) { setFieldError(form, k, v.errors[k]); });
            return;
          }
        }
        var res = auth().saveBankAccount ? auth().saveBankAccount(payload) : { ok: false, error: 'Auth module unavailable.' };
        if (!res.ok) {
          if (res.errors && typeof res.errors === 'object') {
            Object.keys(res.errors).forEach(function (k) { setFieldError(form, k, res.errors[k]); });
          }
          if (res.error) showFormAlert(form, res.error);
          return;
        }
        onComplete(res.user);
      });
    }
  }

  /* =========================================================================
   * 3. EDIT DEMO BANK ACCOUNT MODAL
   * ========================================================================= */
  function openBankEditModal(user, onSave) {
    if (!ui().openModal) return;
    var activeUser = user || (auth().getCurrentUser ? auth().getCurrentUser() : null);
    var existing = (activeUser && activeUser.bankAccount) ? activeUser.bankAccount : null;
    var initBank = existing ? existing.bankName : '';
    var initType = existing ? existing.accountType : 'savings';
    var initBal = existing && Number.isFinite(Number(existing.initialBalance)) ? String(existing.initialBalance) : '';

    var bodyHtml =
      '<div class="auth-safety-note" role="note" style="margin-bottom:16px;">' +
      icon('shield', 16) +
      '  <span><strong>Demo Mode only.</strong> Never enter PIN, OTP, CVV, or real banking passwords.</span>' +
      '</div>' +
      '<form id="edit-bank-form" class="auth-form" novalidate>' +
      '  <div class="auth-alert hidden" data-auth-alert role="alert"></div>' +
      '  <div class="auth-field">' +
      '    <label class="form-label" for="modal-bank-name">Bank Name</label>' +
      '    <input id="modal-bank-name" name="bankName" type="text" class="form-control" maxlength="60" placeholder="e.g., HDFC Bank" value="' + esc(initBank) + '">' +
      '    <div class="bank-chip-grid">' + bankChipsHtml(initBank) + '</div>' +
      '    <span class="auth-error hidden" data-error-for="bankName"></span>' +
      '  </div>' +
      '  <div class="auth-field">' +
      '    <span class="form-label">Account Type</span>' +
      '    <div class="account-type-grid" role="radiogroup">' + accountTypeCardsHtml(initType) + '</div>' +
      '    <span class="auth-error hidden" data-error-for="accountType"></span>' +
      '  </div>' +
      '  <div class="auth-field">' +
      '    <div class="row-between" style="align-items:center;gap:8px;flex-wrap:wrap;">' +
      '      <label class="form-label" for="modal-initial-balance" style="margin:0;">Initial Balance (₹)</label>' +
      '      <span class="balance-preview-pill mono" data-balance-preview>' + esc(initBal ? fmtMoney(initBal) : '₹0') + '</span>' +
      '    </div>' +
      '    <input id="modal-initial-balance" name="initialBalance" type="number" class="form-control mono" min="0" step="1" max="100000000" placeholder="e.g., 12000" value="' + esc(initBal) + '">' +
      '    <span class="auth-error hidden" data-error-for="initialBalance"></span>' +
      '  </div>' +
      '</form>';

    var footerHtml =
      '<button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>' +
      '<button type="button" class="btn btn-primary" data-modal-save-bank>' + icon('check', 15) + ' Save Changes</button>';

    ui().openModal({
      title: 'Edit Demo Bank Account',
      subtitle: 'Manual details saved privately in LocalStorage',
      bodyHtml: bodyHtml,
      footerHtml: footerHtml,
      size: 'md',
      onMount: function (modalRoot) {
        var form = modalRoot.querySelector('#edit-bank-form');
        if (!form) return;
        wireBankFormInteractions(modalRoot);

        function submit() {
          clearAllErrors(form);
          var checkedRadio = form.querySelector('input[name="accountType"]:checked');
          var rawBal = (form.querySelector('#modal-initial-balance') || {}).value;
          var payload = {
            bankName: (form.querySelector('#modal-bank-name') || {}).value || '',
            accountType: checkedRadio ? checkedRadio.value : 'savings',
            initialBalance: rawBal === '' ? NaN : Number(rawBal)
          };
          if (auth().validateBankSetup) {
            var v = auth().validateBankSetup(payload);
            if (!v.valid) {
              Object.keys(v.errors || {}).forEach(function (k) { setFieldError(form, k, v.errors[k]); });
              return;
            }
          }
          var res = auth().saveBankAccount ? auth().saveBankAccount(payload) : { ok: false, error: 'Auth module unavailable.' };
          if (!res.ok) {
            if (res.errors && typeof res.errors === 'object') {
              Object.keys(res.errors).forEach(function (k) { setFieldError(form, k, res.errors[k]); });
            }
            if (res.error) showFormAlert(form, res.error);
            return;
          }
          if (ui().closeModal) ui().closeModal();
          if (ui().toast) ui().toast('Demo bank account updated', 'success');
          if (typeof onSave === 'function') onSave(res.user);
        }

        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          submit();
        });
        var saveBtn = modalRoot.querySelector('[data-modal-save-bank]');
        if (saveBtn) saveBtn.addEventListener('click', submit);
        var cancelBtn = modalRoot.querySelector('[data-modal-cancel]');
        if (cancelBtn) {
          cancelBtn.addEventListener('click', function () {
            if (ui().closeModal) ui().closeModal();
          });
        }
      }
    });
  }

  window.SW.viewsAuth = {
    renderAuthView: renderAuthView,
    renderBankSetupView: renderBankSetupView,
    openBankEditModal: openBankEditModal
  };
})();
