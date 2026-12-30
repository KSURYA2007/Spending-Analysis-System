(function () {
  'use strict';

  window.SW = window.SW || {};

  var VIEW_META = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Your living balance, spending orbit, and risk pulse'
    },
    transactions: {
      title: 'Transactions',
      subtitle: 'Track, search, filter, and manage income & expenses'
    },
    budgets: {
      title: 'Budgets',
      subtitle: 'Set monthly limits and track category utilization'
    },
    risks: {
      title: 'Risk Center',
      subtitle: 'Interactive risk observatory & Health Score breakdown'
    },
    simulator: {
      title: 'What-If Simulator',
      subtitle: 'Test spending changes live without touching saved data'
    },
    heatmap: {
      title: 'Spending Heatmap',
      subtitle: 'Discover when and where your spending clusters'
    },
    analytics: {
      title: 'Analytics',
      subtitle: 'Trends, forecasts, spending orbit & exports'
    }
  };

  var VALID_VIEWS = Object.keys(VIEW_META);

  var appState = {
    state: null,
    activeView: 'dashboard',
    activeMonth: '',
    txFilters: {
      search: '',
      type: 'all',
      category: 'all',
      recurringOnly: false,
      sort: 'newest',
      highlightCategory: null
    },
    dismissedView: false,
    riskFilter: 'all',
    simScenario: null,
    selectedHeatDate: null,
    heatMode: 'month'
  };

  function getEl(id) { return document.getElementById(id); }

  function toast(msg, type, duration) {
    if (window.SW.ui && window.SW.ui.toast) {
      window.SW.ui.toast(msg, type || 'info', duration || 3200);
    }
  }

  function currentMonthFallback() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    return y + '-' + m;
  }

  function parseHashView() {
    var raw = (window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
    return VALID_VIEWS.indexOf(raw) !== -1 ? raw : 'dashboard';
  }

  function setDrawerTriggersExpanded(isOpen) {
    var mobileBtn = getEl('mobile-menu-btn');
    var dockMenuBtn = getEl('dock-menu-btn');
    var val = isOpen ? 'true' : 'false';
    if (mobileBtn) mobileBtn.setAttribute('aria-expanded', val);
    if (dockMenuBtn) dockMenuBtn.setAttribute('aria-expanded', val);
  }

  function closeMobileDrawer() {
    var sidebar = getEl('sidebar');
    var overlay = getEl('sidebar-overlay');
    if (sidebar) sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('open', 'visible', 'active');
    setDrawerTriggersExpanded(false);
    document.body.classList.remove('drawer-open');
  }

  function openMobileDrawer() {
    var sidebar = getEl('sidebar');
    var overlay = getEl('sidebar-overlay');
    if (sidebar) sidebar.classList.add('open');
    if (overlay) overlay.classList.add('open', 'visible', 'active');
    setDrawerTriggersExpanded(true);
    document.body.classList.add('drawer-open');
  }

  function toggleMobileDrawer() {
    var sidebar = getEl('sidebar');
    if (sidebar && sidebar.classList.contains('open')) closeMobileDrawer();
    else openMobileDrawer();
  }

  function syncNavCollection(selector, activeView) {
    document.querySelectorAll(selector).forEach(function (btn) {
      var v = btn.getAttribute('data-view');
      var isActive = v === activeView;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-current', isActive ? 'page' : 'false');
    });
  }

  function syncBadge(el, count) {
    if (!el) return;
    el.textContent = String(count);
    el.classList.toggle('hidden', count <= 0);
  }

  function syncUserChrome(user) {
    var pill = getEl('topbar-user-pill');
    var avatar = getEl('topbar-user-avatar');
    var nameEl = getEl('topbar-user-name');
    var drawerCard = getEl('drawer-user-card');
    var drawerName = getEl('drawer-user-name');
    var drawerEmail = getEl('drawer-user-email');
    var drawerBank = getEl('drawer-bank-summary');

    if (!user) {
      if (pill) pill.classList.add('hidden');
      if (drawerCard) drawerCard.classList.add('hidden');
      return;
    }

    var fullName = String(user.name || 'Demo User').trim();
    var firstName = fullName.split(/\s+/)[0] || fullName;
    var initial = fullName.charAt(0).toUpperCase() || 'D';

    if (pill) pill.classList.remove('hidden');
    if (avatar) avatar.textContent = initial;
    if (nameEl) nameEl.textContent = firstName;

    if (drawerCard) drawerCard.classList.remove('hidden');
    if (drawerName) drawerName.textContent = fullName;
    if (drawerEmail) drawerEmail.textContent = user.email || '';

    if (drawerBank) {
      if (user.bankAccount && user.bankAccount.bankName) {
        var acctLabel = (window.SW.auth && window.SW.auth.getAccountTypeLabel)
          ? window.SW.auth.getAccountTypeLabel(user.bankAccount.accountType)
          : user.bankAccount.accountType;
        var initFmt = (window.SW.utils && window.SW.utils.formatCurrency)
          ? window.SW.utils.formatCurrency(user.bankAccount.initialBalance, (appState.state && appState.state.currency) || 'INR', false)
          : ('₹' + Math.round(Number(user.bankAccount.initialBalance) || 0).toLocaleString('en-IN'));
        drawerBank.textContent = user.bankAccount.bankName + ' · ' + acctLabel + ' · ' + initFmt;
      } else {
        drawerBank.textContent = 'No demo bank account set yet';
      }
    }
  }

  function showAuthGate(mode) {
    var authRoot = getEl('auth-root');
    var shell = getEl('app-shell');
    var dock = getEl('floating-dock');

    closeMobileDrawer();
    if (window.SW.charts && window.SW.charts.destroyAll) {
      window.SW.charts.destroyAll();
    }
    if (shell) shell.classList.add('hidden');
    if (dock) dock.classList.add('hidden');
    if (authRoot) authRoot.classList.remove('hidden');

    if (!authRoot || !window.SW.viewsAuth) return;

    var Auth = window.SW.auth;
    if (mode === 'bank-setup') {
      window.SW.viewsAuth.renderBankSetupView(authRoot, {
        user: Auth && Auth.getCurrentUser ? Auth.getCurrentUser() : null,
        onComplete: function () {
          appState.activeView = 'dashboard';
          try { window.location.hash = '#dashboard'; } catch (e) {}
          toast('Demo bank account saved', 'success');
          renderActiveView();
        },
        onLogout: handleLogout
      });
    } else {
      window.SW.viewsAuth.renderAuthView(authRoot, {
        mode: mode === 'signup' ? 'signup' : 'login',
        onAuthSuccess: async function (res, action) {
          if (window.SW.storage && window.SW.storage.connect) {
            appState.state = await window.SW.storage.connect(appState.activeMonth);
          }
          if (Auth && Auth.needsBankSetup && Auth.needsBankSetup()) {
            showAuthGate('bank-setup');
            return;
          }
          appState.activeView = 'dashboard';
          try { window.location.hash = '#dashboard'; } catch (e) {}
          var uname = (res && res.user && res.user.name) ? res.user.name.split(/\s+/)[0] : '';
          toast(action === 'signup' ? 'Account created' : ('Welcome back' + (uname ? ', ' + uname : '')), 'success');
          renderActiveView();
        },
        onQuickDemo: handleQuickDemo
      });
    }
  }

  function handleQuickDemo() {
    if (!window.SW.auth || !window.SW.auth.startQuickDemoSession) return;
    window.SW.auth.startQuickDemoSession();
    if (window.SW.storage && window.SW.storage.clearCache) {
      window.SW.storage.clearCache();
    }
    if (window.SW.storage && window.SW.storage.loadDemo) {
      appState.state = window.SW.storage.loadDemo(appState.activeMonth);
      appState.selectedHeatDate = null;
      appState.simScenario = null;
    }
    appState.activeView = 'dashboard';
    try { window.location.hash = '#dashboard'; } catch (e) {}
    toast('Signed into Demo Account', 'success');
    renderActiveView();
  }

  async function handleLogout() {
    if (window.SW.storage && window.SW.storage.disconnect) {
      await window.SW.storage.disconnect();
    }
    if (window.SW.auth && window.SW.auth.logout) {
      await window.SW.auth.logout();
    }
    if (window.SW.storage && window.SW.storage.clearCache) {
      window.SW.storage.clearCache();
    }
    appState.state = null;
    closeMobileDrawer();
    if (window.SW.ui && window.SW.ui.closeModal) {
      window.SW.ui.closeModal();
    }
    syncUserChrome(null);
    toast('Logged out', 'info');
    showAuthGate('login');
  }

  function openBankModal() {
    if (!window.SW.viewsAuth || !window.SW.viewsAuth.openBankEditModal) return;
    var user = (window.SW.auth && window.SW.auth.getCurrentUser) ? window.SW.auth.getCurrentUser() : null;
    closeMobileDrawer();
    window.SW.viewsAuth.openBankEditModal(user, function () {
      renderActiveView();
    });
  }

  function syncShellChrome(riskResult, user) {
    var meta = VIEW_META[appState.activeView] || VIEW_META.dashboard;
    var titleEl = getEl('topbar-title');
    var subEl = getEl('topbar-subtitle');
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;

    // Sync Studio Drawer nav items & Floating Transaction Dock items
    syncNavCollection('.nav-item[data-view]', appState.activeView);
    syncNavCollection('.dock-item[data-view]', appState.activeView);

    // Month picker sync
    var mp = getEl('month-picker');
    if (mp && mp.value !== appState.activeMonth) {
      mp.value = appState.activeMonth;
    }

    // Demo badge & toggle button
    var isDemo = appState.state && appState.state.mode === 'demo';
    var demoBadge = getEl('demo-badge');
    if (demoBadge) demoBadge.classList.toggle('hidden', !isDemo);

    var demoBtn = getEl('btn-demo-mode');
    if (demoBtn) {
      var iconHtml = (window.SW.ui && window.SW.ui.icon) ? window.SW.ui.icon(isDemo ? 'x' : 'sparkles', 15) : '';
      demoBtn.innerHTML = iconHtml + ' <span>' + (isDemo ? 'Exit Demo Mode' : 'Load Demo Data') + '</span>';
      demoBtn.classList.toggle('is-active', isDemo);
      demoBtn.classList.toggle('active', isDemo);
    }

    // Risk badge count (critical + high active alerts) synced in drawer + floating dock
    var dismissed = {};
    var dArr = (appState.state && Array.isArray(appState.state.dismissedAlertIds))
      ? appState.state.dismissedAlertIds
      : [];
    for (var i = 0; i < dArr.length; i++) dismissed[dArr[i]] = true;

    var alerts = riskResult && Array.isArray(riskResult.alerts) ? riskResult.alerts : [];
    var urgentCount = alerts.filter(function (a) {
      return a && !dismissed[a.id] && (a.severity === 'critical' || a.severity === 'high');
    }).length;

    syncBadge(getEl('nav-risk-badge'), urgentCount);
    syncBadge(getEl('dock-risk-badge'), urgentCount);

    syncUserChrome(user);
  }

  function buildContext() {
    var st = appState.state;
    var mk = appState.activeMonth;
    var txs = (st && Array.isArray(st.transactions)) ? st.transactions : [];
    var budgets = (st && st.budgets) ? st.budgets : (window.SW.constants ? window.SW.constants.DEFAULT_BUDGETS : { total: 10000, categories: {} });
    var A = window.SW.analytics;
    var R = window.SW.risk;
    var user = (window.SW.auth && window.SW.auth.getCurrentUser) ? window.SW.auth.getCurrentUser() : null;

    var summary = A && A.getMonthlySummary ? A.getMonthlySummary(txs, budgets, mk) : {};
    var categories = A && A.getCategoryBreakdown ? A.getCategoryBreakdown(txs, mk, budgets) : [];
    var dailySeries = A && A.getDailySeries ? A.getDailySeries(txs, mk, budgets.total || 0) : {};
    var monthlySeries = A && A.getMonthlyComparison ? A.getMonthlyComparison(txs, mk, 6) : [];
    var dismissedIds = (st && Array.isArray(st.dismissedAlertIds)) ? st.dismissedAlertIds : [];
    var risk = R && R.analyze
      ? R.analyze(txs, budgets, mk, { dismissedAlertIds: dismissedIds })
      : { alerts: [], healthScore: { score: 0, grade: '—', label: 'No Data', factors: [], isEmpty: true, hasData: false }, summary: { criticalCount: 0, highCount: 0, mediumCount: 0, lowCount: 0, totalActive: 0 } };

    return {
      state: st,
      user: user,
      monthKey: mk,
      summary: summary,
      categories: categories,
      dailySeries: dailySeries,
      monthlySeries: monthlySeries,
      risk: risk,
      txFilters: appState.txFilters,
      riskFilter: appState.riskFilter,
      dismissedView: appState.dismissedView,
      heatMode: appState.heatMode,
      selectedHeatDate: appState.selectedHeatDate,
      navigate: navigate,
      openBankModal: openBankModal,
      logout: handleLogout,
      refresh: function (nextState) {
        if (nextState) {
          appState.state = nextState;
          if (window.SW.storage && window.SW.storage.save) {
            window.SW.storage.save(nextState);
          }
        } else if (window.SW.storage && window.SW.storage.load) {
          appState.state = window.SW.storage.load();
        }
        renderActiveView();
      },
      openTxModal: function (existingTx, prefillDate) {
        if (window.SW.viewsCore && window.SW.viewsCore.openTransactionModal) {
          window.SW.viewsCore.openTransactionModal(existingTx || null, prefillDate || null, buildContext());
        } else {
          toast('Transaction modal unavailable', 'error');
        }
      },
      loadDemo: function () {
        if (window.SW.storage && window.SW.storage.loadDemo) {
          appState.state = window.SW.storage.loadDemo(appState.activeMonth);
          appState.selectedHeatDate = null;
          appState.simScenario = null;
          toast('Demo Mode loaded with sample student scenario', 'success');
          renderActiveView();
        }
      },
      exitDemo: function () {
        if (window.SW.storage && window.SW.storage.exitDemo) {
          appState.state = window.SW.storage.exitDemo();
          appState.selectedHeatDate = null;
          appState.simScenario = null;
          toast('Exited Demo Mode — restored your data', 'info');
          renderActiveView();
        }
      },
      deleteTx: function (id) {
        var tx = (appState.state && Array.isArray(appState.state.transactions))
          ? appState.state.transactions.find(function (t) { return t && t.id === id; })
          : null;
        var doDelete = function () {
          if (window.SW.storage && window.SW.storage.deleteTransaction) {
            appState.state = window.SW.storage.deleteTransaction(appState.state, id);
            toast('Transaction deleted', 'success');
            renderActiveView();
          }
        };
        if (window.SW.ui && window.SW.ui.confirmDialog) {
          window.SW.ui.confirmDialog({
            title: 'Delete Transaction',
            message: 'Delete "' + ((tx && tx.title) || 'this transaction') + '"? This will update your balance, budgets, and risk score immediately.',
            confirmLabel: 'Delete',
            cancelLabel: 'Cancel',
            danger: true
          }).then(function (ok) {
            if (ok) doDelete();
          });
        } else {
          doDelete();
        }
      },
      saveBudgets: function (budgetsObj) {
        if (window.SW.storage && window.SW.storage.updateBudgets) {
          appState.state = window.SW.storage.updateBudgets(appState.state, budgetsObj);
          toast('Budgets saved', 'success');
          renderActiveView();
        }
      },
      dismissAlert: function (alertId) {
        if (window.SW.storage && window.SW.storage.dismissAlert) {
          appState.state = window.SW.storage.dismissAlert(appState.state, alertId);
          toast('Alert dismissed', 'info');
          renderActiveView();
        }
      },
      undismissAlert: function (alertId) {
        var ids = Array.isArray(appState.state.dismissedAlertIds)
          ? appState.state.dismissedAlertIds.filter(function (x) { return x !== alertId; })
          : [];
        appState.state = Object.assign({}, appState.state, { dismissedAlertIds: ids });
        if (window.SW.storage && window.SW.storage.save) {
          window.SW.storage.save(appState.state);
        }
        toast('Alert restored', 'success');
        renderActiveView();
      },
      restoreAlerts: function () {
        if (window.SW.storage && window.SW.storage.restoreAlerts) {
          appState.state = window.SW.storage.restoreAlerts(appState.state);
          appState.riskFilter = 'all';
          toast('All dismissed alerts restored', 'success');
          renderActiveView();
        }
      },
      setTxFilters: function (partial) {
        appState.txFilters = Object.assign({}, appState.txFilters, partial || {});
      },
      setRiskFilter: function (filter) {
        appState.riskFilter = filter || 'all';
        appState.dismissedView = filter === 'dismissed';
      },
      setHeatMode: function (mode) {
        appState.heatMode = mode || 'month';
      },
      setSelectedHeatDate: function (date) {
        appState.selectedHeatDate = date || null;
      }
    };
  }

  function showRenderError(container, err) {
    var msg = (err && err.message) ? err.message : String(err || 'Unknown error');
    var esc = (window.SW.utils && window.SW.utils.escapeHtml)
      ? window.SW.utils.escapeHtml
      : function (s) { return String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    container.innerHTML =
      '<div class="card card-glass" style="border-color:rgba(225,29,72,0.28);background:rgba(255,241,242,0.82);padding:24px;">' +
      '<h3 style="margin:0 0 8px;color:#be123c;">Something went wrong rendering this view</h3>' +
      '<p class="muted mono" style="margin:0;font-size:0.84rem;">' + esc(msg) + '</p>' +
      '</div>';
  }

  function renderActiveView() {
    // Enforce Demo Auth → Bank Setup → App Shell gate
    if (window.SW.auth) {
      if (window.SW.auth.isAuthenticated && !window.SW.auth.isAuthenticated()) {
        showAuthGate('login');
        return;
      }
      if (window.SW.auth.needsBankSetup && window.SW.auth.needsBankSetup()) {
        showAuthGate('bank-setup');
        return;
      }
    }

    // Authenticated & bank configured — reveal app shell
    var authRoot = getEl('auth-root');
    var shell = getEl('app-shell');
    var dock = getEl('floating-dock');
    if (authRoot) {
      authRoot.classList.add('hidden');
      authRoot.innerHTML = '';
    }
    if (shell) shell.classList.remove('hidden');
    if (dock) dock.classList.remove('hidden');

    if (!appState.state && window.SW.storage && window.SW.storage.load) {
      appState.state = window.SW.storage.load();
    }

    if (window.SW.charts && window.SW.charts.destroyAll) {
      window.SW.charts.destroyAll();
    }

    var ctx = buildContext();
    syncShellChrome(ctx.risk, ctx.user);

    document.querySelectorAll('section.view[data-view]').forEach(function (sec) {
      sec.classList.toggle('active', sec.getAttribute('data-view') === appState.activeView);
    });

    var container = getEl('view-' + appState.activeView);
    if (!container) return;

    try {
      var core = window.SW.viewsCore || {};
      var insights = window.SW.viewsInsights || {};
      switch (appState.activeView) {
        case 'dashboard':
          if (core.renderDashboard) core.renderDashboard(container, ctx);
          break;
        case 'transactions':
          if (core.renderTransactions) core.renderTransactions(container, ctx);
          break;
        case 'budgets':
          if (core.renderBudgets) core.renderBudgets(container, ctx);
          break;
        case 'risks':
          if (insights.renderRiskCenter) insights.renderRiskCenter(container, ctx);
          break;
        case 'simulator':
          if (insights.renderSimulator) insights.renderSimulator(container, ctx);
          break;
        case 'heatmap':
          if (insights.renderHeatmap) insights.renderHeatmap(container, ctx);
          break;
        case 'analytics':
          if (insights.renderAnalytics) insights.renderAnalytics(container, ctx);
          break;
        default:
          if (core.renderDashboard) core.renderDashboard(container, ctx);
      }
    } catch (err) {
      console.error('[SpendWise] Error rendering view "' + appState.activeView + '":', err);
      showRenderError(container, err);
    }
  }

  function navigate(view, options) {
    var target = VALID_VIEWS.indexOf(view) !== -1 ? view : 'dashboard';
    options = options || {};

    if (options.txFilters) {
      appState.txFilters = Object.assign({
        search: '',
        type: 'all',
        category: 'all',
        recurringOnly: false,
        sort: 'newest',
        highlightCategory: null
      }, options.txFilters);
    }
    if (options.riskFilter) {
      appState.riskFilter = options.riskFilter;
      appState.dismissedView = options.riskFilter === 'dismissed';
    }
    if (options.monthKey) {
      appState.activeMonth = options.monthKey;
    }

    appState.activeView = target;
    if (window.location.hash !== '#' + target) {
      try {
        window.location.hash = '#' + target;
      } catch (e) {
        // Ignore hash assignment issues in restricted contexts
      }
    }
    closeMobileDrawer();
    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openNewTx() {
    if (window.SW.viewsCore && window.SW.viewsCore.openTransactionModal) {
      window.SW.viewsCore.openTransactionModal(null, null, buildContext());
    } else {
      toast('Transaction modal unavailable', 'error');
    }
  }

  function wireShellEvents() {
    // Studio Drawer navigation items
    document.querySelectorAll('.nav-item[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = btn.getAttribute('data-view');
        if (v) navigate(v);
      });
    });

    // Floating Transaction Dock navigation items
    document.querySelectorAll('.dock-item[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = btn.getAttribute('data-view');
        if (v) navigate(v);
      });
    });

    // Floating Dock Quick Add CTA
    var dockAddBtn = getEl('dock-add-btn');
    if (dockAddBtn) dockAddBtn.addEventListener('click', openNewTx);

    // Floating Dock Menu button
    var dockMenuBtn = getEl('dock-menu-btn');
    if (dockMenuBtn) dockMenuBtn.addEventListener('click', toggleMobileDrawer);

    // Studio Drawer triggers
    var mobileBtn = getEl('mobile-menu-btn');
    if (mobileBtn) mobileBtn.addEventListener('click', toggleMobileDrawer);

    var closeBtn = getEl('sidebar-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeMobileDrawer);

    var overlay = getEl('sidebar-overlay');
    if (overlay) overlay.addEventListener('click', closeMobileDrawer);

    // Profile & Logout buttons
    var logoutTop = getEl('btn-logout-top');
    if (logoutTop) logoutTop.addEventListener('click', handleLogout);

    var logoutDrawer = getEl('btn-logout');
    if (logoutDrawer) logoutDrawer.addEventListener('click', handleLogout);

    var editBankBtn = getEl('btn-edit-bank');
    if (editBankBtn) editBankBtn.addEventListener('click', openBankModal);

    // Month picker
    var monthPicker = getEl('month-picker');
    if (monthPicker) {
      monthPicker.addEventListener('change', function () {
        var val = monthPicker.value;
        if (/^\d{4}-\d{2}$/.test(val)) {
          appState.activeMonth = val;
          appState.selectedHeatDate = null;
          appState.simScenario = null;
          var session = window.SW.auth && window.SW.auth.getSession ? window.SW.auth.getSession() : null;
          if (session && !session.isQuickDemo && window.SW.storage && window.SW.storage.connect) {
            window.SW.storage.connect(val).then(function (state) {
              if (appState.activeMonth !== val) return;
              appState.state = state;
              renderActiveView();
            }).catch(function (error) {
              console.error('[SpendWise] Could not load the selected month:', error);
              toast('Could not load this month from the server: ' + error.message, 'error', 5000);
            });
          } else {
            renderActiveView();
          }
        }
      });
    }

    // Topbar Add Transaction CTA
    var addBtn = getEl('btn-add-tx');
    if (addBtn) addBtn.addEventListener('click', openNewTx);

    // Demo Mode toggle
    var demoBtn = getEl('btn-demo-mode');
    if (demoBtn) {
      demoBtn.addEventListener('click', function () {
        var isDemo = appState.state && appState.state.mode === 'demo';
        if (isDemo) {
          if (window.SW.storage && window.SW.storage.exitDemo) {
            appState.state = window.SW.storage.exitDemo();
            appState.selectedHeatDate = null;
            appState.simScenario = null;
            toast('Exited Demo Mode — restored previous data', 'info');
            renderActiveView();
          }
        } else {
          if (window.SW.storage && window.SW.storage.loadDemo) {
            appState.state = window.SW.storage.loadDemo(appState.activeMonth);
            appState.selectedHeatDate = null;
            appState.simScenario = null;
            toast('Demo Mode activated (college student scenario)', 'success');
            renderActiveView();
          }
        }
      });
    }

    // Export JSON Backup
    var exportBtn = getEl('btn-export-data');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        try {
          if (window.SW.storage && window.SW.storage.exportJSON && window.SW.utils && window.SW.utils.downloadFile) {
            var json = window.SW.storage.exportJSON(appState.state);
            var stamp = window.SW.utils.todayIso ? window.SW.utils.todayIso() : 'backup';
            window.SW.utils.downloadFile('spendwise-backup-' + stamp + '.json', json, 'application/json;charset=utf-8');
            toast('Backup exported as JSON', 'success');
          }
        } catch (err) {
          console.error('[SpendWise] Export failed:', err);
          toast('Failed to export JSON backup', 'error');
        }
      });
    }

    // Import JSON Backup
    var importBtn = getEl('btn-import-data');
    var importInput = getEl('input-import-file');
    if (importBtn && importInput) {
      importBtn.addEventListener('click', function () {
        importInput.value = '';
        importInput.click();
      });
      importInput.addEventListener('change', function () {
        var file = importInput.files && importInput.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var text = String(reader.result || '');
            if (!window.SW.storage || !window.SW.storage.importJSON) {
              toast('Import module unavailable', 'error');
              return;
            }
            var res = window.SW.storage.importJSON(text);
            if (!res || !res.ok || !res.state) {
              toast((res && res.error) ? ('Import failed: ' + res.error) : 'Invalid JSON backup file', 'error', 4500);
              return;
            }
            appState.state = res.state;
            if (window.SW.storage.save) window.SW.storage.save(res.state);
            appState.selectedHeatDate = null;
            appState.simScenario = null;
            toast('Backup imported (' + (res.state.transactions ? res.state.transactions.length : 0) + ' transactions)', 'success');
            renderActiveView();
          } catch (err) {
            console.error('[SpendWise] Import error:', err);
            toast('Could not parse JSON backup file', 'error', 4500);
          } finally {
            importInput.value = '';
          }
        };
        reader.onerror = function () {
          toast('Failed to read selected file', 'error');
          importInput.value = '';
        };
        reader.readAsText(file);
      });
    }

    // Reset Data
    var resetBtn = getEl('btn-reset-data');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        var doReset = function () {
          if (window.SW.storage && window.SW.storage.resetAll) {
            appState.state = window.SW.storage.resetAll();
          }
          appState.txFilters = { search: '', type: 'all', category: 'all', recurringOnly: false, sort: 'newest', highlightCategory: null };
          appState.riskFilter = 'all';
          appState.dismissedView = false;
          appState.selectedHeatDate = null;
          appState.simScenario = null;
          toast('Account data cleared and reset to defaults', 'info');
          renderActiveView();
        };

        if (window.SW.ui && window.SW.ui.confirmDialog) {
          window.SW.ui.confirmDialog({
            title: 'Reset All Data?',
            message: 'This will permanently delete all your saved transactions and reset budgets to defaults. Consider exporting a JSON backup first.',
            confirmLabel: 'Reset Data',
            cancelLabel: 'Cancel',
            danger: true
          }).then(function (confirmed) {
            if (confirmed) doReset();
          });
        } else {
          doReset();
        }
      });
    }

    // Browser back/forward hash routing
    window.addEventListener('hashchange', function () {
      var nextView = parseHashView();
      if (nextView !== appState.activeView) {
        appState.activeView = nextView;
        closeMobileDrawer();
        renderActiveView();
      }
    });

    // Global Escape shortcut closes Studio Drawer
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        var sidebar = getEl('sidebar');
        if (sidebar && sidebar.classList.contains('open')) {
          closeMobileDrawer();
        }
      }
    });
  }

  async function boot() {
    try {
      appState.activeMonth = (window.SW.utils && window.SW.utils.monthKey && window.SW.utils.todayIso)
        ? window.SW.utils.monthKey(window.SW.utils.todayIso())
        : currentMonthFallback();

      appState.activeView = parseHashView();
      var hasSession = window.SW.auth && window.SW.auth.restoreSession
        ? await window.SW.auth.restoreSession()
        : false;
      var session = window.SW.auth && window.SW.auth.getSession ? window.SW.auth.getSession() : null;
      if (hasSession && session && !session.isQuickDemo && window.SW.storage && window.SW.storage.connect) {
        appState.state = await window.SW.storage.connect(appState.activeMonth);
      } else {
        appState.state = (window.SW.storage && window.SW.storage.load)
          ? window.SW.storage.load()
          : { version: 1, mode: 'user', currency: 'INR', budgets: { total: 10000, categories: {} }, transactions: [], dismissedAlertIds: [] };
      }

      wireShellEvents();
      renderActiveView();
    } catch (err) {
      console.error('[SpendWise] Fatal boot error:', err);
      var main = getEl('main-content');
      if (main) {
        main.innerHTML =
          '<div class="card card-glass" style="margin:24px;border-color:rgba(225,29,72,0.3);background:rgba(255,241,242,0.85);padding:24px;">' +
          '<h2 style="margin:0 0 8px;color:#be123c;">SpendWise failed to initialize</h2>' +
          '<p class="muted mono" style="margin:0;">' + String(err && err.message ? err.message : err).replace(/</g, '&lt;') + '</p>' +
          '</div>';
      }
    }
  }

  window.SW.app = {
    refresh: function () { renderActiveView(); },
    navigate: navigate,
    getState: function () { return appState.state; },
    getContext: buildContext,
    logout: handleLogout,
    openBankModal: openBankModal,
    openTransactionModal: function (tx, prefillDate) {
      if (window.SW.viewsCore && window.SW.viewsCore.openTransactionModal) {
        window.SW.viewsCore.openTransactionModal(tx || null, prefillDate || null, buildContext());
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
